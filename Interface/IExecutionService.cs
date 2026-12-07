using OpsRescue.DTOs;

namespace OpsRescue.Interface
{
    public interface IExecutionService
    {
        Task<DispatchExecutionResponseDto> DispatchExecutionAsync(DispatchExecutionRequestDto dto, string approvedBy, string callerRole);
        Task<RecoveryExecutionSummaryDto?> GetExecutionStatusAsync(string incidentId);
    }
}
