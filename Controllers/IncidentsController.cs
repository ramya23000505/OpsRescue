using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OpsRescue.DTOs;
using OpsRescue.Interface;
using OpsRescue.Services.AI;

namespace OpsRescue.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin,Operations Manager,Operations User")]
    public class IncidentsController : ControllerBase
    {
        private readonly IIncidentService _incidentService;
        private readonly ILlmAdvisoryService _advisoryService;

        public IncidentsController(IIncidentService incidentService, ILlmAdvisoryService advisoryService)
        {
            _incidentService = incidentService;
            _advisoryService = advisoryService;
        }

        [HttpGet]
        [ProducesResponseType(typeof(List<IncidentListDto>), StatusCodes.Status200OK)]
        public async Task<IActionResult> GetIncidents()
        {
            var incidents = await _incidentService.GetIncidentsListAsync(200);
            return Ok(incidents);
        }

        [HttpGet("{id}")]
        [ProducesResponseType(typeof(IncidentDetailDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> GetIncidentById(string id)
        {
            var incident = await _incidentService.GetIncidentDetailsAsync(id);
            if (incident == null)
            {
                return NotFound(new { message = $"Incident '{id}' not found." });
            }
            return Ok(incident);
        }

        [HttpPost]
        [Authorize(Roles = "Admin,Operations Manager,Operations User")]
        [ProducesResponseType(typeof(IncidentListDto), StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        public async Task<IActionResult> CreateIncident([FromBody] CreateIncidentRequestDto dto)
        {
            try
            {
                var actor = User.FindFirstValue(ClaimTypes.Name) ?? "Operations Operator";
                var created = await _incidentService.CreateIncidentAsync(dto, actor);
                return CreatedAtAction(nameof(GetIncidentById), new { id = created.IncidentId }, created);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpPatch("{id}/status")]
        [Authorize(Roles = "Admin,Operations Manager,Operations User")]
        [ProducesResponseType(typeof(IncidentListDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> UpdateStatus(string id, [FromBody] UpdateIncidentStatusRequestDto dto)
        {
            try
            {
                var actor = User.FindFirstValue(ClaimTypes.Name) ?? "Operations Operator";
                var updated = await _incidentService.UpdateIncidentStatusAsync(id, dto.Status, actor);
                if (updated == null)
                    return NotFound(new { message = $"Incident '{id}' not found." });
                return Ok(updated);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpPost("{id}/notes")]
        [Authorize(Roles = "Admin,Operations Manager,Operations User")]
        [ProducesResponseType(typeof(IncidentTimelineEventDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> AddNote(string id, [FromBody] AddIncidentNoteRequestDto dto)
        {
            try
            {
                var actor = User.FindFirstValue(ClaimTypes.Name) ?? "Operations Operator";
                var entry = await _incidentService.AddIncidentNoteAsync(id, dto.Note, actor);
                if (entry == null)
                    return NotFound(new { message = $"Incident '{id}' not found." });
                return Ok(entry);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpPost("{id}/advisory-summary")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> AdvisorySummary(string id, CancellationToken cancellationToken)
        {
            var incident = await _incidentService.GetIncidentDetailsAsync(id);
            if (incident == null) return NotFound(new { message = $"Incident '{id}' not found." });
            var summary = await _advisoryService.CreateSummaryAsync(incident, cancellationToken);
            return Ok(summary);
        }
    }
}
