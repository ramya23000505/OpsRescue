using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using OpsRescue.Data;
using OpsRescue.Models;
using OpsRescue.Services;

namespace OpsRescue.Tests;

public class AuthenticationAndIncidentTests
{
    [Fact]
    public void Jwt_contains_the_requested_role_claim()
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Jwt:Key"] = "01234567890123456789012345678901",
            ["Jwt:Issuer"] = "OpsRescueAPI",
            ["Jwt:Audience"] = "OpsRescueClient"
        }).Build();
        var token = new JwtService(configuration).GenerateToken(1, "operator", "operator@example.com", "Operations User");
        var parsed = new JwtSecurityTokenHandler().ReadJwtToken(token);
        Assert.Equal("Operations User", parsed.Claims.Single(c => c.Type == ClaimTypes.Role).Value);
    }

    [Fact]
    public async Task Incident_status_and_note_are_persistable_in_the_audit_model()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new AppDbContext(options);
        db.Incidents.Add(new Incident { IncidentId = "INC-LIFE", IncidentType = "Lifecycle", RootCause = "Test", Severity = "P2 HIGH", Status = "Investigating" });
        db.IncidentTimelineEvents.Add(new IncidentTimelineEvent { IncidentId = "INC-LIFE", Stage = "Workflow Transition", Title = "Status changed to Mitigating", Description = "Test note", SeverityBadge = "UPDATE", Source = "Test" });
        await db.SaveChangesAsync();
        var incident = await db.Incidents.SingleAsync(i => i.IncidentId == "INC-LIFE");
        incident.Status = "Resolved";
        await db.SaveChangesAsync();
        Assert.Equal("Resolved", (await db.Incidents.SingleAsync(i => i.IncidentId == "INC-LIFE")).Status);
        Assert.Single(await db.IncidentTimelineEvents.ToListAsync());
    }
}
