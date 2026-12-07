using OpsRescue.DTOs;

namespace OpsRescue.Interface
{
    public interface IIncidentService
    {
        Task<List<IncidentListDto>> GetIncidentsListAsync(int take = 200);
        Task<IncidentDetailDto?> GetIncidentDetailsAsync(string incidentId);
        Task<IncidentListDto> CreateIncidentAsync(CreateIncidentRequestDto dto, string actorName);
        Task<IncidentListDto?> UpdateIncidentStatusAsync(string incidentId, string status, string actorName);
        Task<IncidentTimelineEventDto?> AddIncidentNoteAsync(string incidentId, string note, string actorName);
    }
}
