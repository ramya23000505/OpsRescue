using System.ComponentModel.DataAnnotations;

namespace OpsRescue.DTOs;

public sealed class DetectionRuleDto
{
    public int Id { get; set; }
    public string RuleCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Scope { get; set; } = string.Empty;
    public string ThresholdLabel { get; set; } = string.Empty;
    public string KeywordsCsv { get; set; } = string.Empty;
    public string DefaultSeverity { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public sealed class UpdateDetectionRuleRequestDto
{
    [Required, MaxLength(80)]
    public string ThresholdLabel { get; set; } = string.Empty;

    [Required]
    public string KeywordsCsv { get; set; } = string.Empty;

    [Required, MaxLength(30)]
    public string DefaultSeverity { get; set; } = "P2 HIGH";
}

public sealed class CreateDetectionRuleRequestDto
{
    [Required, MaxLength(20)]
    public string RuleCode { get; set; } = string.Empty;

    [Required, MaxLength(120)]
    public string Name { get; set; } = string.Empty;

    [Required]
    public string Description { get; set; } = string.Empty;

    [Required, MaxLength(60)]
    public string Scope { get; set; } = "Global Multimodal";

    [Required, MaxLength(80)]
    public string ThresholdLabel { get; set; } = string.Empty;

    [Required]
    public string KeywordsCsv { get; set; } = string.Empty;

    [Required, MaxLength(30)]
    public string DefaultSeverity { get; set; } = "P2 HIGH";

    public bool IsActive { get; set; } = true;
}
