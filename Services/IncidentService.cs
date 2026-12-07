using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using OpsRescue.Data;
using OpsRescue.DTOs;
using OpsRescue.Hubs;
using OpsRescue.Interface;
using OpsRescue.Models;
using System.Globalization;

namespace OpsRescue.Services
{
    public class IncidentService : IIncidentService
    {
        private readonly AppDbContext _context;
        private readonly IHubContext<IncidentHub> _hubContext;

        public IncidentService(AppDbContext context, IHubContext<IncidentHub> hubContext)
        {
            _context = context;
            _hubContext = hubContext;
        }

        public async Task<List<IncidentListDto>> GetIncidentsListAsync(int take = 200)
        {
            take = Math.Clamp(take, 1, 200);
            var incidents = await _context.Incidents
                .AsNoTracking()
                .Include(i => i.BlastRadius)
                .Include(i => i.ExposureDossiers)
                .Include(i => i.SlaRiskAssessment)
                .ThenInclude(s => s!.ShipmentContext)
                .OrderBy(i => i.RemainingSlaBufferMinutes)
                .Take(take)
                .ToListAsync();

            var eventByIncident = await _context.OperationalEvents
                .AsNoTracking()
                .Where(e => e.IncidentId != null)
                .GroupBy(e => e.IncidentId!)
                .Select(g => new { IncidentId = g.Key, EventId = g.OrderByDescending(x => x.Id).First().EventId })
                .ToDictionaryAsync(x => x.IncidentId, x => x.EventId);

            return incidents.Select(i => MapToListDto(i, eventByIncident.GetValueOrDefault(i.IncidentId))).ToList();
        }

        public async Task<IncidentDetailDto?> GetIncidentDetailsAsync(string incidentId)
        {
            var normalizedId = incidentId.Trim().ToUpperInvariant();

            var incident = await _context.Incidents
                .AsNoTracking()
                .Include(i => i.BlastRadius)
                .Include(i => i.ExposureDossiers)
                .Include(i => i.TimelineEvents)
                .Include(i => i.RecoveryExecutions)
                .Include(i => i.ApprovalLogs)
                .Include(i => i.TrustScores)
                .Include(i => i.SlaRiskAssessment)
                    .ThenInclude(s => s!.ShipmentContext)
                .FirstOrDefaultAsync(i => i.IncidentId == normalizedId);

            if (incident == null)
            {
                return null;
            }

            var linkedEventId = await _context.OperationalEvents
                .AsNoTracking()
                .Where(e => e.IncidentId == normalizedId)
                .OrderByDescending(e => e.Id)
                .Select(e => e.EventId)
                .FirstOrDefaultAsync();

            var blast = incident.BlastRadius ?? new ImpactBlastRadius
            {
                IncidentId = incident.IncidentId,
                RootIncidents = 1,
                Shipments = 1,
                PurchaseOrders = 1,
                Consignees = incident.ExposureDossiers.Count
            };

            int totalBlast = blast.RootIncidents + blast.Shipments + blast.PurchaseOrders + blast.Consignees;
            var latestExec = incident.RecoveryExecutions.OrderByDescending(e => e.DispatchedAt).FirstOrDefault();
            var latestApproval = incident.ApprovalLogs.OrderByDescending(a => a.ApprovedAt).FirstOrDefault();
            var trustScore = incident.TrustScores.OrderByDescending(t => t.EvaluatedAt).FirstOrDefault();
            var baseDto = MapToListDto(incident, linkedEventId);

            return new IncidentDetailDto
            {
                IncidentId = baseDto.IncidentId,
                IncidentType = baseDto.IncidentType,
                Severity = baseDto.Severity,
                Status = baseDto.Status,
                RootCause = baseDto.RootCause,
                CargoValue = baseDto.CargoValue,
                CargoValueFormatted = baseDto.CargoValueFormatted,
                LiquidatedPenalty = baseDto.LiquidatedPenalty,
                LiquidatedPenaltyFormatted = baseDto.LiquidatedPenaltyFormatted,
                RemainingSlaBufferMinutes = baseDto.RemainingSlaBufferMinutes,
                RemainingSlaBufferFormatted = baseDto.RemainingSlaBufferFormatted,
                TotalBlastRadius = totalBlast,
                AffectedAccounts = baseDto.AffectedAccounts,
                CreatedAt = baseDto.CreatedAt,
                ShipmentId = baseDto.ShipmentId,
                Route = baseDto.Route,
                TargetSla = baseDto.TargetSla,
                SlaBuffer = baseDto.SlaBuffer,
                Carrier = baseDto.Carrier,
                Driver = baseDto.Driver,
                Vehicle = baseDto.Vehicle,
                Cargo = baseDto.Cargo,
                EventId = baseDto.EventId,
                PropagationModel = incident.PropagationModel,
                BlastRadiusBreakdown = new BlastRadiusBreakdownDto
                {
                    RootIncidents = blast.RootIncidents,
                    Shipments = blast.Shipments,
                    PurchaseOrders = blast.PurchaseOrders,
                    Consignees = blast.Consignees
                },
                Timeline = incident.TimelineEvents
                    .OrderBy(t => t.EventTime)
                    .Select(t => new IncidentTimelineEventDto
                    {
                        Id = t.Id,
                        EventTime = t.EventTime,
                        EventTimeFormatted = t.EventTime.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
                        Stage = t.Stage,
                        Title = t.Title,
                        Description = t.Description,
                        SeverityBadge = t.SeverityBadge,
                        Source = t.Source
                    }).ToList(),
                LatestExecution = latestExec != null ? new RecoveryExecutionSummaryDto
                {
                    ExecutionId = latestExec.ExecutionId,
                    StrategyId = latestExec.StrategyId,
                    StrategyName = latestExec.StrategyName,
                    Status = latestExec.Status,
                    DispatchedAtFormatted = latestExec.DispatchedAt.ToString("yyyy-MM-dd HH:mm:ss"),
                    EstimatedRendezvousFormatted = latestExec.EstimatedRendezvousAt?.ToString("yyyy-MM-dd HH:mm:ss") ?? "TBD",
                    AssignedPartner = latestExec.AssignedPartner,
                    VehicleId = latestExec.VehicleId,
                    CurrentLocation = latestExec.CurrentLocation
                } : null,
                LatestApproval = latestApproval != null ? new ManagerApprovalSummaryDto
                {
                    StrategyId = latestApproval.StrategyId,
                    StrategyName = latestApproval.StrategyName,
                    ApprovedBy = latestApproval.ApprovedBy,
                    ApprovedAtFormatted = latestApproval.ApprovedAt.ToString("yyyy-MM-dd HH:mm:ss"),
                    ApprovalTier = latestApproval.ApprovalTier,
                    Notes = latestApproval.Notes
                } : null,
                TrustScore = trustScore != null ? new AccountabilityTrustScoreSummaryDto
                {
                    RecoveryStrategyId = trustScore.RecoveryStrategyId,
                    PredictedRecoveryTimeMins = trustScore.PredictedRecoveryTimeMins,
                    ActualRecoveryTimeMins = trustScore.ActualRecoveryTimeMins,
                    TrustScorePct = trustScore.TrustScorePct,
                    PredictionAccuracyGrade = trustScore.PredictionAccuracyGrade,
                    VarianceReason = trustScore.VarianceReason
                } : null
            };
        }

        public async Task<IncidentListDto> CreateIncidentAsync(CreateIncidentRequestDto dto, string actorName)
        {
            if (string.IsNullOrWhiteSpace(dto.Title) || string.IsNullOrWhiteSpace(dto.ShipmentId) || string.IsNullOrWhiteSpace(dto.Route))
            {
                throw new ArgumentException("Title, ShipmentId, and Route are required.");
            }

            var incidentId = !string.IsNullOrWhiteSpace(dto.IncidentId)
                ? dto.IncidentId.Trim().ToUpperInvariant()
                : $"INC-{Random.Shared.Next(2000, 9999)}";

            while (await _context.Incidents.AnyAsync(i => i.IncidentId == incidentId))
            {
                incidentId = $"INC-{Random.Shared.Next(2000, 9999)}";
            }

            var now = DateTime.UtcNow;
            var severity = string.IsNullOrWhiteSpace(dto.Severity) ? "P2 HIGH" : dto.Severity.Trim();

            var incident = new Incident
            {
                IncidentId = incidentId,
                IncidentType = dto.Title.Trim(),
                RootCause = string.IsNullOrWhiteSpace(dto.RootCause)
                    ? "Manual operational incident declared; root-cause investigation pending."
                    : dto.RootCause.Trim(),
                Severity = severity,
                PropagationModel = "Active Causal Graph",
                Status = "Active Triage",
                CargoValue = dto.CargoValue,
                LiquidatedPenalty = dto.LiquidatedPenalty,
                RemainingSlaBufferMinutes = dto.RemainingSlaBufferMinutes,
                CreatedAt = now
            };

            var slaAssessment = new SlaRiskAssessment
            {
                IncidentId = incidentId,
                ShipmentId = dto.ShipmentId.Trim().ToUpperInvariant(),
                Route = dto.Route.Trim(),
                Severity = severity,
                BreachProbability = severity.Contains("P1", StringComparison.OrdinalIgnoreCase) ? 82.00m : 58.00m,
                RiskTier = severity.Contains("P1", StringComparison.OrdinalIgnoreCase) ? "Critical Risk" : "Elevated Risk",
                RiskBaselineDelta = "+12.0% vs baseline",
                TimeToSlaBreachMinutes = dto.RemainingSlaBufferMinutes,
                HardBreachThresholdTime = now.AddMinutes(dto.RemainingSlaBufferMinutes).ToString("hh:mm tt") + " UTC",
                ProjectedDelay = "+45m",
                CommittedSlaWindow = now.AddMinutes(dto.RemainingSlaBufferMinutes).ToString("hh:mm tt") + " UTC",
                FinancialExposure = dto.LiquidatedPenalty,
                FinancialExposureType = "Contractual liquidated damages",
                RemainingBufferBadge = $"{dto.RemainingSlaBufferMinutes} mins"
            };

            var timeline = new IncidentTimelineEvent
            {
                IncidentId = incidentId,
                EventTime = now,
                Stage = "Incident Triage",
                Title = "Incident Declared",
                Description = $"Incident {incidentId} created by {actorName} for shipment {slaAssessment.ShipmentId} on {slaAssessment.Route}.",
                SeverityBadge = severity,
                Source = string.IsNullOrWhiteSpace(dto.EventId) ? "Manual Entry" : $"Event {dto.EventId}"
            };

            _context.Incidents.Add(incident);
            _context.SlaRiskAssessments.Add(slaAssessment);
            _context.IncidentTimelineEvents.Add(timeline);
            await _context.SaveChangesAsync();

            incident.SlaRiskAssessment = slaAssessment;
            var result = MapToListDto(incident, dto.EventId);

            try
            {
                await _hubContext.Clients.Group(IncidentHub.InternalOperationsGroup).SendAsync("IncidentCreated", result);
            }
            catch
            {
                // Non-blocking
            }

            return result;
        }

        public async Task<IncidentListDto?> UpdateIncidentStatusAsync(string incidentId, string status, string actorName)
        {
            if (string.IsNullOrWhiteSpace(status))
                throw new ArgumentException("Status is required.");

            var normalizedId = incidentId.Trim().ToUpperInvariant();
            var incident = await _context.Incidents
                .Include(i => i.BlastRadius)
                .Include(i => i.ExposureDossiers)
                .Include(i => i.SlaRiskAssessment)
                    .ThenInclude(s => s!.ShipmentContext)
                .FirstOrDefaultAsync(i => i.IncidentId == normalizedId);

            if (incident == null)
                return null;

            var cleanStatus = status.Trim();
            incident.Status = cleanStatus;

            var timeline = new IncidentTimelineEvent
            {
                IncidentId = normalizedId,
                EventTime = DateTime.UtcNow,
                Stage = "Workflow Transition",
                Title = $"Status changed to {cleanStatus}",
                Description = $"Lifecycle status updated to '{cleanStatus}' by {actorName}.",
                SeverityBadge = cleanStatus.Equals("Resolved", StringComparison.OrdinalIgnoreCase) ? "RESOLVED" : "UPDATE",
                Source = "Operations Workflow"
            };

            _context.IncidentTimelineEvents.Add(timeline);
            await _context.SaveChangesAsync();

            try
            {
                await _hubContext.Clients.Group(IncidentHub.InternalOperationsGroup).SendAsync("IncidentStatusChanged", new
                {
                    incidentId = normalizedId,
                    status = cleanStatus,
                    timestamp = DateTime.UtcNow
                });
            }
            catch
            {
                // Non-blocking
            }

            return MapToListDto(incident, null);
        }

        public async Task<IncidentTimelineEventDto?> AddIncidentNoteAsync(string incidentId, string note, string actorName)
        {
            if (string.IsNullOrWhiteSpace(note))
                throw new ArgumentException("Note cannot be empty.");

            var normalizedId = incidentId.Trim().ToUpperInvariant();
            var exists = await _context.Incidents.AnyAsync(i => i.IncidentId == normalizedId);
            if (!exists)
                return null;

            var now = DateTime.UtcNow;
            var entry = new IncidentTimelineEvent
            {
                IncidentId = normalizedId,
                EventTime = now,
                Stage = "Investigation Note",
                Title = $"Note by {actorName}",
                Description = note.Trim(),
                SeverityBadge = "NOTE",
                Source = "Operations Log"
            };

            _context.IncidentTimelineEvents.Add(entry);
            await _context.SaveChangesAsync();

            var dto = new IncidentTimelineEventDto
            {
                Id = entry.Id,
                EventTime = entry.EventTime,
                EventTimeFormatted = entry.EventTime.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
                Stage = entry.Stage,
                Title = entry.Title,
                Description = entry.Description,
                SeverityBadge = entry.SeverityBadge,
                Source = entry.Source
            };

            try
            {
                await _hubContext.Clients.Group(IncidentHub.InternalOperationsGroup).SendAsync("IncidentNoteAdded", new
                {
                    incidentId = normalizedId,
                    entry = dto
                });
            }
            catch
            {
                // Non-blocking
            }

            return dto;
        }

        private static IncidentListDto MapToListDto(Incident i, string? linkedEventId)
        {
            var blast = i.BlastRadius;
            int totalBlast = blast != null
                ? (blast.RootIncidents + blast.Shipments + blast.PurchaseOrders + blast.Consignees)
                : (1 + i.ExposureDossiers.Count);

            var sla = i.SlaRiskAssessment;
            var shipCtx = sla?.ShipmentContext;

            return new IncidentListDto
            {
                IncidentId = i.IncidentId,
                IncidentType = i.IncidentType,
                Severity = i.Severity,
                Status = i.Status,
                RootCause = i.RootCause,
                CargoValue = i.CargoValue,
                CargoValueFormatted = FormatCurrency(i.CargoValue),
                LiquidatedPenalty = i.LiquidatedPenalty,
                LiquidatedPenaltyFormatted = FormatCurrency(i.LiquidatedPenalty),
                RemainingSlaBufferMinutes = i.RemainingSlaBufferMinutes,
                RemainingSlaBufferFormatted = $"{i.RemainingSlaBufferMinutes} mins",
                TotalBlastRadius = totalBlast,
                AffectedAccounts = i.ExposureDossiers.Count,
                CreatedAt = i.CreatedAt,
                ShipmentId = sla?.ShipmentId ?? $"SHP-{i.Id + 1040}",
                Route = sla?.Route ?? "National Highway Corridor",
                TargetSla = sla?.CommittedSlaWindow ?? "12:00 PM IST",
                SlaBuffer = sla?.RemainingBufferBadge ?? $"{i.RemainingSlaBufferMinutes} mins",
                Carrier = i.IncidentId switch
                {
                    "INC-1001" => "BlueDart Express",
                    "INC-1002" => "SafeMove Logistics",
                    "INC-1003" => "NorthStar Freight",
                    "INC-1004" => "BlueDart Express",
                    "INC-1005" => "TransExpress Logistics",
                    _ => "BlueDart Express"
                },
                Driver = i.IncidentId switch
                {
                    "INC-1001" => "S. Murugan",
                    "INC-1002" => "A. Patil",
                    "INC-1003" => "R. Kumar",
                    "INC-1004" => "M. Anand",
                    "INC-1005" => "K. Varma",
                    _ => "Assigned Driver"
                },
                Vehicle = shipCtx?.AssignedVehicle ?? "KA-01-HH-9912",
                Cargo = shipCtx?.Criticality ?? $"{FormatCurrency(i.CargoValue)} cargo",
                EventId = linkedEventId ?? i.IncidentId switch
                {
                    "INC-1001" => "EVT-9401",
                    "INC-1002" => "EVT-9398",
                    "INC-1003" => "EVT-9394",
                    "INC-1004" => "EVT-9389",
                    "INC-1005" => "EVT-9382",
                    _ => "MANUAL"
                }
            };
        }

        private static string FormatCurrency(decimal amount)
        {
            if (amount >= 10000000m)
            {
                var cr = amount / 10000000m;
                return $"₹ {cr:0.##} Cr";
            }
            if (amount >= 100000m)
            {
                var lakhs = amount / 100000m;
                return $"₹ {lakhs:0.##} Lakhs";
            }
            return $"₹ {amount:N0}";
        }
    }
}
