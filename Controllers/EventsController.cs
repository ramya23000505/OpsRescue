using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using OpsRescue.Data;
using OpsRescue.DTOs;
using OpsRescue.Hubs;
using OpsRescue.Interface;
using OpsRescue.Models;
using OpsRescue.Services.Messaging;

namespace OpsRescue.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin,Operations Manager,Operations User")]
    public class EventsController : ControllerBase
    {
        private readonly IHubContext<IncidentHub> _hubContext;
        private readonly AppDbContext _context;
        private readonly IIncidentService _incidentService;
        private readonly IRabbitMqEventPublisher _eventPublisher;

        public EventsController(
            IHubContext<IncidentHub> hubContext,
            AppDbContext context,
            IIncidentService incidentService,
            IRabbitMqEventPublisher eventPublisher)
        {
            _hubContext = hubContext;
            _context = context;
            _incidentService = incidentService;
            _eventPublisher = eventPublisher;
        }

        [HttpGet]
        [ProducesResponseType(typeof(List<OperationalEventDto>), StatusCodes.Status200OK)]
        public async Task<IActionResult> GetEvents()
        {
            var events = await _context.OperationalEvents
                .AsNoTracking()
                .OrderByDescending(e => e.Id)
                .Take(200)
                .Select(e => MapToDto(e))
                .ToListAsync();

            return Ok(events);
        }

        [HttpPost]
        [Authorize(Roles = "Admin,Operations Manager,Operations User")]
        [ProducesResponseType(typeof(OperationalEventDto), StatusCodes.Status201Created)]
        public async Task<IActionResult> CreateEvent([FromBody] CreateOperationalEventRequestDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            var eventId = $"EVT-{Guid.NewGuid().ToString("N")[..4].ToUpperInvariant()}";
            var now = DateTime.UtcNow;

            var entity = new OperationalEvent
            {
                EventId = eventId,
                EventTime = now.ToString("hh:mm tt"),
                Title = dto.Title.Trim(),
                ShipmentId = dto.ShipmentId.Trim().ToUpperInvariant(),
                Cargo = string.IsNullOrWhiteSpace(dto.Cargo) ? "General cargo" : dto.Cargo.Trim(),
                Quantity = string.IsNullOrWhiteSpace(dto.Quantity) ? "—" : dto.Quantity.Trim(),
                Route = dto.Route.Trim(),
                Severity = string.IsNullOrWhiteSpace(dto.Severity) ? "P2 HIGH" : dto.Severity.Trim(),
                Status = "Pending Triage",
                Origin = string.IsNullOrWhiteSpace(dto.Origin) ? "Manual Operations Entry" : dto.Origin.Trim(),
                RuleCode = string.IsNullOrWhiteSpace(dto.Rule) ? "MANUAL" : dto.Rule.Trim(),
                CreatedAt = now
            };

            _context.OperationalEvents.Add(entity);
            await _context.SaveChangesAsync();

            var result = MapToDto(entity);
            try
            {
                await _hubContext.Clients.Group(IncidentHub.InternalOperationsGroup).SendAsync("EventCreated", result);
            }
            catch
            {
                // Non-blocking
            }

            return CreatedAtAction(nameof(GetEvents), new { id = entity.EventId }, result);
        }

        [HttpPatch("{eventId}/triage")]
        [Authorize(Roles = "Admin,Operations Manager,Operations User")]
        [ProducesResponseType(typeof(OperationalEventDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> TriageEvent(string eventId)
        {
            var normalizedId = eventId.Trim().ToUpperInvariant();
            var entity = await _context.OperationalEvents.FirstOrDefaultAsync(e => e.EventId == normalizedId);
            if (entity == null)
                return NotFound(new { message = $"Event '{eventId}' not found." });

            entity.Status = "Triaged";
            await _context.SaveChangesAsync();

            return Ok(MapToDto(entity));
        }

        [HttpPost("{eventId}/escalate")]
        [Authorize(Roles = "Admin,Operations Manager,Operations User")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> EscalateEvent(string eventId)
        {
            var normalizedId = eventId.Trim().ToUpperInvariant();
            var entity = await _context.OperationalEvents.FirstOrDefaultAsync(e => e.EventId == normalizedId);
            if (entity == null)
                return NotFound(new { message = $"Event '{eventId}' not found." });

            var actor = User.FindFirstValue(ClaimTypes.Name) ?? "Operations Operator";

            IncidentListDto incidentDto;
            if (!string.IsNullOrWhiteSpace(entity.IncidentId))
            {
                var existing = await _incidentService.GetIncidentDetailsAsync(entity.IncidentId);
                if (existing != null)
                {
                    entity.Status = "Escalated";
                    await _context.SaveChangesAsync();
                    return Ok(new { eventRecord = MapToDto(entity), incident = existing });
                }
            }

            incidentDto = await _incidentService.CreateIncidentAsync(new CreateIncidentRequestDto
            {
                Title = entity.Title,
                ShipmentId = entity.ShipmentId,
                Route = entity.Route,
                Severity = entity.Severity,
                RootCause = $"Escalated from {entity.EventId} ({entity.Origin}).",
                EventId = entity.EventId,
                RemainingSlaBufferMinutes = entity.Severity.Contains("P1", StringComparison.OrdinalIgnoreCase) ? 40 : 90
            }, actor);

            entity.Status = "Escalated";
            entity.IncidentId = incidentDto.IncidentId;
            await _context.SaveChangesAsync();

            return Ok(new { eventRecord = MapToDto(entity), incident = incidentDto });
        }

        /// <summary>
        /// Simulates an incoming real-time IoT anomaly or telematics exception,
        /// persists it in MySQL, creates a corresponding incident if needed, and broadcasts over SignalR.
        /// </summary>
        [HttpPost("simulate-anomaly")]
        [Authorize(Roles = "Admin,Operations Manager,Operations User")]
        [ProducesResponseType(typeof(SimulateAnomalyResponseDto), StatusCodes.Status200OK)]
        public async Task<IActionResult> SimulateAnomaly([FromBody] SimulateAnomalyRequestDto dto)
        {
            var eventId = $"EVT-{Guid.NewGuid().ToString("N")[..4].ToUpperInvariant()}";
            var now = DateTime.UtcNow;
            var actor = User.FindFirstValue(ClaimTypes.Name) ?? "Telemetry Rule Engine";
            var shipmentId = string.IsNullOrWhiteSpace(dto.ShipmentId)
                ? $"SHP-{Random.Shared.Next(1200, 1999)}"
                : dto.ShipmentId.Trim().ToUpperInvariant();

            var incident = await _incidentService.CreateIncidentAsync(new CreateIncidentRequestDto
            {
                Title = dto.AnomalyType,
                ShipmentId = shipmentId,
                Route = dto.CorridorLocation,
                Severity = dto.Severity,
                RootCause = $"{dto.Description} ({dto.SensorReading})",
                EventId = eventId,
                RemainingSlaBufferMinutes = dto.Severity.Contains("P1", StringComparison.OrdinalIgnoreCase) ? 35 : 85
            }, actor);

            var entity = new OperationalEvent
            {
                EventId = eventId,
                EventTime = now.ToString("hh:mm tt"),
                Title = dto.AnomalyType,
                ShipmentId = shipmentId,
                Cargo = "Cold-Chain Sensitive Cargo",
                Quantity = "Automated Telemetry",
                Route = dto.CorridorLocation,
                Severity = dto.Severity,
                Status = "Active Triage",
                Origin = dto.EventSource,
                RuleCode = "IOT-AUTO",
                IncidentId = incident.IncidentId,
                CreatedAt = now
            };

            _context.OperationalEvents.Add(entity);
            await _context.SaveChangesAsync();

            var payload = new
            {
                eventId = eventId,
                incidentId = incident.IncidentId,
                source = dto.EventSource,
                anomalyType = dto.AnomalyType,
                severity = dto.Severity,
                location = dto.CorridorLocation,
                sensorReading = dto.SensorReading,
                timestamp = now,
                message = $"Live Disruption Alert: {dto.AnomalyType} on {dto.CorridorLocation} ({dto.SensorReading})"
            };

            try
            {
                await _hubContext.Clients.Group(IncidentHub.InternalOperationsGroup).SendAsync("NewDisruptionDetected", payload);
                await _eventPublisher.PublishAsync("disruption.detected", payload);
            }
            catch
            {
                // Non-blocking
            }

            return Ok(new SimulateAnomalyResponseDto
            {
                EventId = eventId,
                IncidentId = incident.IncidentId,
                Status = "Exception Detected & Triage Initiated",
                Timestamp = now,
                Message = $"Simulated event '{eventId}' persisted and broadcasted to Control Tower. Linked incident {incident.IncidentId}.",
                BroadcastedToControlTower = true
            });
        }

        private static OperationalEventDto MapToDto(OperationalEvent e) => new()
        {
            Id = e.EventId,
            Time = e.EventTime,
            Title = e.Title,
            ShipmentId = e.ShipmentId,
            Cargo = e.Cargo,
            Quantity = e.Quantity,
            Route = e.Route,
            Severity = e.Severity,
            Status = e.Status,
            Origin = e.Origin,
            Rule = e.RuleCode,
            IncidentId = e.IncidentId
        };
    }
}
