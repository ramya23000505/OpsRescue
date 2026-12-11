using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace OpsRescue.Models;

[Table("detection_rules")]
public sealed class DetectionRule
{
    [Key, Column("id")]
    public int Id { get; set; }

    [Required, Column("rule_code"), MaxLength(20)]
    public string RuleCode { get; set; } = string.Empty;

    [Required, Column("name"), MaxLength(120)]
    public string Name { get; set; } = string.Empty;

    [Required, Column("description")]
    public string Description { get; set; } = string.Empty;

    [Required, Column("scope"), MaxLength(60)]
    public string Scope { get; set; } = string.Empty;

    [Required, Column("threshold_label"), MaxLength(80)]
    public string ThresholdLabel { get; set; } = string.Empty;

    [Required, Column("keywords_csv")]
    public string KeywordsCsv { get; set; } = string.Empty;

    [Required, Column("default_severity"), MaxLength(30)]
    public string DefaultSeverity { get; set; } = "P2 HIGH";

    [Column("is_active")]
    public bool IsActive { get; set; } = true;

    [Column("updated_at")]
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
