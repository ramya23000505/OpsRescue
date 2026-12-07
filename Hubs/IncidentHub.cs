using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace OpsRescue.Hubs
{
    [Authorize(Roles = "Admin,Operations Manager,Operations User")]
    public class IncidentHub : Hub
    {
        public const string HubPath = "/hubs/incidents";
        public const string ControlTowerHubPath = "/hubs/controltower";
        public const string InternalOperationsGroup = "InternalOperations";

        public override async Task OnConnectedAsync()
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, InternalOperationsGroup);
            await base.OnConnectedAsync();
        }

        public async Task JoinIncidentGroup(string incidentId)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, incidentId.Trim().ToUpperInvariant());
        }

        public async Task LeaveIncidentGroup(string incidentId)
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, incidentId.Trim().ToUpperInvariant());
        }
    }
}
