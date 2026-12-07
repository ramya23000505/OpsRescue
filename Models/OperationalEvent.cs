using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace OpsRescue.Models
{
    [Table("operational_events")]
    public class OperationalEvent
    {
        [Key, Column("id")]
        public int Id { get; set; }

        [Required, Column("event_id"), MaxLength(50)]
        public string EventId { get; set; } = string.Empty;

        [Required, Column("event_time"), MaxLength(30)]
        public string EventTime { get; set; } = string.Empty;

        [Required, Column("title"), MaxLength(150)]
        public string Title { get; set; } = string.Empty;

        [Required, Column("shipment_id"), MaxLength(50)]
        public string ShipmentId { get; set; } = string.Empty;

        [Required, Column("cargo"), MaxLength(150)]
        public string Cargo { get; set; } = string.Empty;

        [Required, Column("quantity"), MaxLength(80)]
        public string Quantity { get; set; } = string.Empty;

        [Required, Column("route"), MaxLength(150)]
        public string Route { get; set; } = string.Empty;

        [Required, Column("severity"), MaxLength(50)]
        public string Severity { get; set; } = string.Empty;

        [Required, Column("status"), MaxLength(50)]
        public string Status { get; set; } = "Pending Triage";

        [Required, Column("origin"), MaxLength(150)]
        public string Origin { get; set; } = string.Empty;

        [Required, Column("rule_code"), MaxLength(50)]
        public string RuleCode { get; set; } = string.Empty;

        [Column("incident_id"), MaxLength(50)]
        public string? IncidentId { get; set; }

        [Column("created_at")]
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
