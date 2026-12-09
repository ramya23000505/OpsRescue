using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Distributed;
using OpsRescue.Data;
using OpsRescue.DTOs;
using OpsRescue.Hubs;
using OpsRescue.Interface;
using OpsRescue.Models;
using OpsRescue.Services.Messaging;

namespace OpsRescue.Services
{
    public class ExecutionService : IExecutionService
    {
        private readonly AppDbContext _context;
        private readonly IHubContext<IncidentHub> _hubContext;
        private readonly IPolicyService _policyService;
        private readonly IRabbitMqEventPublisher _eventPublisher;
        private readonly IDistributedCache _cache;

        public ExecutionService(
            AppDbContext context,
            IHubContext<IncidentHub> hubContext,
            IPolicyService policyService,
            IRabbitMqEventPublisher eventPublisher,
            IDistributedCache cache)
        {
            _context = context;
            _hubContext = hubContext;
            _policyService = policyService;
            _eventPublisher = eventPublisher;
            _cache = cache;
        }

        public async Task<DispatchExecutionResponseDto> DispatchExecutionAsync(
            DispatchExecutionRequestDto dto,
            string approvedBy,
            string callerRole)
        {
            var normalizedIncidentId = dto.IncidentId.Trim().ToUpperInvariant();
            var normalizedStrategyId = dto.StrategyId.Trim().ToUpperInvariant();

            var incident = await _context.Incidents
                .FirstOrDefaultAsync(i => i.IncidentId == normalizedIncidentId);

            if (incident == null)
            {
                throw new KeyNotFoundException($"Incident '{dto.IncidentId}' not found.");
            }

            var strategy = await _context.SimulationStrategies
                .AsNoTracking()
                .FirstOrDefaultAsync(s => s.IncidentId == normalizedIncidentId && s.StrategyId == normalizedStrategyId);

            if (strategy == null)
            {
                throw new KeyNotFoundException($"Strategy '{dto.StrategyId}' not found for incident '{dto.IncidentId}'.");
            }

            var policy = await _policyService.EvaluatePolicyAsync(normalizedIncidentId, normalizedStrategyId);

            // Enforce governance tier against caller role
            bool requiresExecutiveAdmin = policy.RequiredApprovalTier.Contains("Tier 3", StringComparison.OrdinalIgnoreCase)
                                       || policy.RequiredApprovalTier.Contains("Tier 4", StringComparison.OrdinalIgnoreCase);

            if (requiresExecutiveAdmin && !string.Equals(callerRole, "Admin", StringComparison.OrdinalIgnoreCase))
            {
                throw new UnauthorizedAccessException(
                    $"Policy governance violation: '{strategy.Title}' ({policy.EstimatedInterventionCostFormatted}) requires {policy.RequiredApprovalTier} Admin authorization.");
            }

            var strategyName = strategy.Title;
            var approvalTier = policy.RequiredApprovalTier;
            var executionId = $"EXEC-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";
            var now = DateTime.UtcNow;
            var estimatedRendezvous = now.AddMinutes(35);

            var partner = !string.IsNullOrWhiteSpace(dto.AssignedPartner)
                ? dto.AssignedPartner.Trim()
                : "TransExpress Fast-Response Unit";

            var vehicle = !string.IsNullOrWhiteSpace(dto.VehicleId)
                ? dto.VehicleId.Trim()
                : "TRK-RELIEF-401";

            var location = "Highway Fast-Track Corridor";

            var execution = new RecoveryExecution
            {
                ExecutionId = executionId,
                IncidentId = normalizedIncidentId,
                StrategyId = normalizedStrategyId,
                StrategyName = strategyName,
                DispatchedAt = now,
                EstimatedRendezvousAt = estimatedRendezvous,
                Status = "Dispatched",
                AssignedPartner = partner,
                VehicleId = vehicle,
                CurrentLocation = location,
                ActionNotes = dto.ActionNotes ?? $"Dispatched under {approvalTier} policy guidelines."
            };

            var approvalLog = new ManagerApprovalLog
            {
                IncidentId = normalizedIncidentId,
                StrategyId = normalizedStrategyId,
                StrategyName = strategyName,
                ApprovedBy = string.IsNullOrWhiteSpace(approvedBy) ? "Operations Manager" : approvedBy,
                ApprovedAt = now,
                ApprovalTier = approvalTier,
                Notes = dto.ActionNotes
            };

            var timelineEntry = new IncidentTimelineEvent
            {
                IncidentId = normalizedIncidentId,
                EventTime = now,
                Stage = "Recovery Execution",
                Title = $"Strategy Dispatched ({executionId})",
                Description = $"{strategyName} approved under {approvalTier} by {approvalLog.ApprovedBy}. Assigned {partner} ({vehicle}).",
                SeverityBadge = "DISPATCHED",
                Source = "Execution Engine"
            };

            incident.Status = "Dispatched";

            _context.RecoveryExecutions.Add(execution);
            _context.ManagerApprovalLogs.Add(approvalLog);
            _context.IncidentTimelineEvents.Add(timelineEntry);
            await _context.SaveChangesAsync();
            await _cache.RemoveAsync("opsrescue:controltower:dashboard");

            var response = new DispatchExecutionResponseDto
            {
                ExecutionId = executionId,
                IncidentId = normalizedIncidentId,
                StrategyId = normalizedStrategyId,
                StrategyName = strategyName,
                Status = "Dispatched",
                DispatchedAt = now,
                DispatchedAtFormatted = now.ToString("yyyy-MM-dd HH:mm:ss"),
                EstimatedRendezvousAt = estimatedRendezvous,
                EstimatedRendezvousFormatted = estimatedRendezvous.ToString("yyyy-MM-dd HH:mm:ss"),
                AssignedPartner = partner,
                VehicleId = vehicle,
                CurrentLocation = location,
                ApprovalTier = approvalTier,
                Message = $"Strategy '{strategyName}' successfully approved and dispatched. Live tracking initiated."
            };

            try
            {
                await _hubContext.Clients.Group(IncidentHub.InternalOperationsGroup).SendAsync("ExecutionDispatched", response);
                await _eventPublisher.PublishAsync("recovery.dispatched", response);
                await _hubContext.Clients.Group(IncidentHub.InternalOperationsGroup).SendAsync("IncidentStatusChanged", new
                {
                    incidentId = normalizedIncidentId,
                    status = "Dispatched",
                    timestamp = now
                });
            }
            catch
            {
                // Non-blocking if clients not connected yet
            }

            return response;
        }

        public async Task<RecoveryExecutionSummaryDto?> GetExecutionStatusAsync(string incidentId)
        {
            var normalizedId = incidentId.Trim().ToUpperInvariant();

            var exec = await _context.RecoveryExecutions
                .AsNoTracking()
                .Where(e => e.IncidentId == normalizedId)
                .OrderByDescending(e => e.DispatchedAt)
                .FirstOrDefaultAsync();

            if (exec == null)
            {
                var incidentExists = await _context.Incidents
                    .AsNoTracking()
                    .AnyAsync(incident => incident.IncidentId == normalizedId);
                if (!incidentExists)
                {
                    throw new KeyNotFoundException($"Incident '{incidentId}' not found.");
                }

                return null;
            }

            return new RecoveryExecutionSummaryDto
            {
                ExecutionId = exec.ExecutionId,
                StrategyId = exec.StrategyId,
                StrategyName = exec.StrategyName,
                Status = exec.Status,
                DispatchedAtFormatted = exec.DispatchedAt.ToString("yyyy-MM-dd HH:mm:ss"),
                EstimatedRendezvousFormatted = exec.EstimatedRendezvousAt?.ToString("yyyy-MM-dd HH:mm:ss") ?? "TBD",
                AssignedPartner = exec.AssignedPartner,
                VehicleId = exec.VehicleId,
                CurrentLocation = exec.CurrentLocation
            };
        }
    }
}
