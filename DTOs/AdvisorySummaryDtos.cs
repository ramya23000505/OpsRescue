namespace OpsRescue.DTOs;

public sealed class AdvisorySummaryResponseDto
{
    public string IncidentId { get; set; } = string.Empty;
    public string Summary { get; set; } = string.Empty;
    public string Explanation { get; set; } = string.Empty;
    public bool GeneratedByExternalLlm { get; set; }
    public string GovernanceNotice { get; set; } = string.Empty;
}
