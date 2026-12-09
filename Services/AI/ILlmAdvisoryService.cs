using OpsRescue.DTOs;

namespace OpsRescue.Services.AI;

public sealed record AdvisorySummaryDto(string IncidentId, string Summary, string Explanation, bool GeneratedByExternalLlm, string GovernanceNotice);

public interface ILlmAdvisoryService
{
    Task<AdvisorySummaryDto?> CreateSummaryAsync(IncidentDetailDto incident, CancellationToken cancellationToken = default);
}
