using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OpsRescue.DTOs;
using OpsRescue.Interface;
using System.Security.Claims;

namespace OpsRescue.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin,Operations Manager,Operations User")]
    public class ExecutionController : ControllerBase
    {
        private readonly IExecutionService _executionService;

        public ExecutionController(IExecutionService executionService)
        {
            _executionService = executionService;
        }

        /// <summary>
        /// Dispatches and executes an approved recovery strategy for an incident.
        /// Restricted to Operations Manager and Admin roles; enforces policy approval tiers.
        /// </summary>
        [HttpPost("dispatch")]
        [Authorize(Roles = "Operations Manager,Admin")]
        [ProducesResponseType(typeof(DispatchExecutionResponseDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> DispatchExecution([FromBody] DispatchExecutionRequestDto dto)
        {
            if (!ModelState.IsValid)
            {
                return BadRequest(ModelState);
            }

            try
            {
                var approvedBy = User.FindFirstValue(ClaimTypes.Name)
                                 ?? User.FindFirstValue("unique_name")
                                 ?? User.Identity?.Name
                                 ?? "Operations Manager";

                var callerRole = User.FindFirstValue(ClaimTypes.Role) ?? string.Empty;

                var response = await _executionService.DispatchExecutionAsync(dto, approvedBy, callerRole);
                return Ok(response);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (UnauthorizedAccessException ex)
            {
                return StatusCode(StatusCodes.Status403Forbidden, new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(StatusCodes.Status500InternalServerError, new { message = ex.Message });
            }
        }

        /// <summary>
        /// Gets the latest recovery execution status for an incident.
        /// </summary>
        [HttpGet("{incidentId}")]
        [ProducesResponseType(typeof(RecoveryExecutionSummaryDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> GetExecutionStatus(string incidentId)
        {
            try
            {
                var status = await _executionService.GetExecutionStatusAsync(incidentId);
                if (status == null)
                {
                    return NotFound(new { message = $"No recovery execution exists for incident '{incidentId}'." });
                }
                return Ok(status);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
        }
    }
}
