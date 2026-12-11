using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OpsRescue.Data;
using OpsRescue.DTOs;

namespace OpsRescue.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Admin")]
public sealed class AdminController : ControllerBase
{
    private readonly AppDbContext _context;

    public AdminController(AppDbContext context) => _context = context;

    [HttpGet("registration-requests")]
    public async Task<ActionResult<IReadOnlyList<RegistrationRequestDto>>> GetRegistrationRequests(
        [FromQuery] string status = "Pending",
        CancellationToken cancellationToken = default)
    {
        var requestedStatus = string.IsNullOrWhiteSpace(status) ? "Pending" : status.Trim();
        var normalizedStatus = new[] { "Pending", "Approved", "Rejected" }
            .FirstOrDefault(value => string.Equals(value, requestedStatus, StringComparison.OrdinalIgnoreCase));
        if (normalizedStatus is null)
            return BadRequest(new { message = "Status must be Pending, Approved, or Rejected." });

        var users = await _context.Users
            .AsNoTracking()
            .Include(user => user.OperationsManagerProfile)
            .Include(user => user.OperationsUserProfile)
            .Include(user => user.DeliveryPartnerProfile)
            .Where(user => user.ApprovalStatus == normalizedStatus)
            .OrderBy(user => user.CreatedAt)
            .ToListAsync(cancellationToken);

        return Ok(users.Select(MapRequest).ToList());
    }

    [HttpPatch("registration-requests/{userId:int}")]
    public async Task<ActionResult<RegistrationRequestDto>> DecideRegistrationRequest(
        int userId,
        [FromBody] RegistrationDecisionDto dto,
        CancellationToken cancellationToken = default)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var user = await _context.Users
            .Include(item => item.OperationsManagerProfile)
            .Include(item => item.OperationsUserProfile)
            .Include(item => item.DeliveryPartnerProfile)
            .FirstOrDefaultAsync(item => item.Id == userId, cancellationToken);
        if (user is null) return NotFound(new { message = $"User {userId} was not found." });

        if (string.Equals(user.Role, "Admin", StringComparison.OrdinalIgnoreCase))
            return BadRequest(new { message = "Admin accounts cannot be managed through the public registration queue." });

        user.ApprovalStatus = dto.Decision.Trim();
        user.ReviewedAt = DateTime.UtcNow;
        var reviewerClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        user.ReviewedBy = int.TryParse(reviewerClaim, out var reviewerId) ? reviewerId : null;
        await _context.SaveChangesAsync(cancellationToken);

        return Ok(MapRequest(user));
    }

    private static RegistrationRequestDto MapRequest(Models.User user)
    {
        var manager = user.OperationsManagerProfile;
        var operatorProfile = user.OperationsUserProfile;
        var partner = user.DeliveryPartnerProfile;
        return new RegistrationRequestDto
        {
            UserId = user.Id,
            FullName = $"{user.FirstName} {user.LastName}".Trim(),
            Username = user.Username,
            Email = user.Email,
            PhoneNumber = user.PhoneNumber,
            Role = user.Role,
            EmployeeId = manager?.EmployeeId ?? operatorProfile?.EmployeeId,
            Department = manager?.Department ?? operatorProfile?.Department,
            BranchLocation = manager?.BranchLocation ?? operatorProfile?.BranchLocation,
            Designation = manager?.Designation ?? operatorProfile?.Designation,
            PartnerId = partner?.PartnerId,
            CompanyName = partner?.CompanyName,
            VehicleNumber = partner?.VehicleNumber,
            OperatingLocation = partner?.OperatingLocation,
            ApprovalStatus = user.ApprovalStatus,
            CreatedAt = user.CreatedAt,
            ReviewedBy = user.ReviewedBy,
            ReviewedAt = user.ReviewedAt
        };
    }
}
