using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using OpsRescue.DTOs;
using OpsRescue.Interface;
using OpsRescue.Services;

namespace OpsRescue.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly IAuthInterface _authService;

        public AuthController(IAuthInterface authService)
        {
            _authService = authService;
        }

        [AllowAnonymous]
        [HttpGet("roles/fields")]
        public IActionResult GetRoleRegistrationFields()
        {
            var roleFields = new
            {
                commonFields = new[] { "firstName", "lastName", "username", "email", "phoneNumber", "password" },
                roles = new Dictionary<string, string[]>
                {
                    ["Operations Manager"] = new[] { "employeeId", "department", "branchLocation", "designation" },
                    ["Operations User"] = new[] { "employeeId", "department", "branchLocation", "designation" },
                    ["Delivery Partner"] = new[] { "partnerId", "companyName", "vehicleNumber", "operatingLocation" }
                }
            };

            return Ok(roleFields);
        }

        [Authorize(Roles = "Admin")]
        [HttpGet("roles/admin-fields")]
        public IActionResult GetAdminAccountFields()
        {
            var roleFields = new
            {
                commonFields = new[] { "firstName", "lastName", "username", "email", "phoneNumber", "password" },
                roles = new Dictionary<string, string[]>
                {
                    ["Admin"] = Array.Empty<string>(),
                    ["Operations Manager"] = new[] { "employeeId", "department", "branchLocation", "designation" },
                    ["Operations User"] = new[] { "employeeId", "department", "branchLocation", "designation" },
                    ["Delivery Partner"] = new[] { "partnerId", "companyName", "vehicleNumber", "operatingLocation" }
                }
            };

            return Ok(roleFields);
        }

        [AllowAnonymous]
        [EnableRateLimiting("registration")]
        [HttpPost("register")]
        public async Task<IActionResult> Register([FromBody] RegisterDto dto)
        {
            try
            {
                var result = await _authService.RegisterAsync(dto);
                return Accepted(result);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new { message = ex.Message });
            }
        }

        [Authorize(Roles = "Admin")]
        [EnableRateLimiting("admin-account-creation")]
        [HttpPost("users")]
        public async Task<IActionResult> CreateUser([FromBody] RegisterDto dto)
        {
            var actorClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!int.TryParse(actorClaim, out var actorUserId))
                return Unauthorized(new { message = "Invalid token claims." });

            try
            {
                await _authService.CreateUserForAdminAsync(dto, actorUserId);
                return StatusCode(StatusCodes.Status201Created, new { message = "User account created." });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new { message = ex.Message });
            }
        }

        [Authorize(Roles = "Admin")]
        [EnableRateLimiting("admin-account-creation")]
        [HttpPost("admin")]
        public async Task<IActionResult> CreateAdmin([FromBody] RegisterDto dto)
        {
            var actorClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!int.TryParse(actorClaim, out var actorUserId))
                return Unauthorized(new { message = "Invalid token claims." });

            try
            {
                await _authService.CreateAdminAsync(dto, actorUserId);
                return StatusCode(StatusCodes.Status201Created, new { message = "Admin account created." });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new { message = ex.Message });
            }
        }

        [AllowAnonymous]
        [EnableRateLimiting("login")]
        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginDto dto)
        {
            try
            {
                var result = await _authService.LoginAsync(dto);
                return Ok(result);
            }
            catch (AccountApprovalException ex)
            {
                return StatusCode(StatusCodes.Status403Forbidden, new { message = ex.Message });
            }
            catch (UnauthorizedAccessException)
            {
                return Unauthorized(new { message = "Invalid credentials." });
            }
        }

        [Authorize]
        [HttpGet("me")]
        public async Task<IActionResult> GetCurrentUserProfile()
        {
            var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!int.TryParse(userIdClaim, out int userId))
                return Unauthorized();

            var profile = await _authService.GetUserWithProfileAsync(userId);
            return profile is null ? NotFound() : Ok(profile);
        }
    }
}
