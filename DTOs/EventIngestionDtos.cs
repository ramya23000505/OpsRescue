using System.ComponentModel.DataAnnotations;

namespace OpsRescue.DTOs
{
    public class SimulateAnomalyRequestDto
    {
        [Required]
        public string EventSource { get; set; } = "Carrier IoT Telematics (TRK-882)";

        [Required]
        public string AnomalyType { get; set; } = "Temperature Excursion";

        [Required]
        public string Severity { get; set; } = "P1 CRITICAL";

        public string CorridorLocation { get; set; } = "NH-544 KM 88.2";

        public string SensorReading { get; set; } = "Current: +5.2°C (Threshold: +2.0°C to +8.0°C)";

        public string Description { get; set; } = "Thermal spike detected due to compressor intermittent cutoff.";

        public string? ShipmentId { get; set; }
    }

    public class SimulateAnomalyResponseDto
    {
        public string EventId { get; set; } = string.Empty;
        public string IncidentId { get; set; } = string.Empty;
        public string Status { get; set; } = "Exception Detected & Triage Initiated";
        public DateTime Timestamp { get; set; } = DateTime.UtcNow;
        public string Message { get; set; } = string.Empty;
        public bool BroadcastedToControlTower { get; set; } = true;
    }

    public class OperationalEventDto
    {
        public string Id { get; set; } = string.Empty;
        public string Time { get; set; } = string.Empty;
        public DateTime Timestamp { get; set; }
        public string Title { get; set; } = string.Empty;
        public string ShipmentId { get; set; } = string.Empty;
        public string Cargo { get; set; } = string.Empty;
        public string Quantity { get; set; } = string.Empty;
        public string Route { get; set; } = string.Empty;
        public string Severity { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public string Origin { get; set; } = string.Empty;
        public string Rule { get; set; } = string.Empty;
        public string? IncidentId { get; set; }
    }

    public class CreateOperationalEventRequestDto
    {
        [Required]
        public string Title { get; set; } = string.Empty;

        [Required]
        public string ShipmentId { get; set; } = string.Empty;

        [Required]
        public string Route { get; set; } = string.Empty;

        public string Cargo { get; set; } = "General cargo";
        public string Quantity { get; set; } = "—";
        public string Severity { get; set; } = "P2 HIGH";
        public string Origin { get; set; } = "Manual Operations Entry";
        public string Rule { get; set; } = "MANUAL";
    }
}
