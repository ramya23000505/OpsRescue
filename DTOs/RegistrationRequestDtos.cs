using System.ComponentModel.DataAnnotations;

namespace OpsRescue.DTOs;

public sealed class RegistrationRequestDto
{
    public int UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Username { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public string? EmployeeId { get; set; }
    public string? Department { get; set; }
    public string? BranchLocation { get; set; }
    public string? Designation { get; set; }
    public string? PartnerId { get; set; }
    public string? CompanyName { get; set; }
    public string? VehicleNumber { get; set; }
    public string? OperatingLocation { get; set; }
    public string ApprovalStatus { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public int? ReviewedBy { get; set; }
    public DateTime? ReviewedAt { get; set; }
}

public sealed class RegistrationDecisionDto
{
    [Required]
    [RegularExpression("^(Approved|Rejected)$", ErrorMessage = "Decision must be Approved or Rejected.")]
    public string Decision { get; set; } = string.Empty;
}
