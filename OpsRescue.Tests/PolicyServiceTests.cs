using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using OpsRescue.Data;
using OpsRescue.Models;
using OpsRescue.Services;

namespace OpsRescue.Tests;

public class PolicyServiceTests
{
    private static (AppDbContext Db, PolicyService Service) CreateContext(decimal outlay)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var db = new AppDbContext(options);
        db.Incidents.Add(new Incident
        {
            IncidentId = "INC-TEST",
            IncidentType = "Test incident",
            RootCause = "Test",
            Severity = "P2 HIGH",
            Status = "Active Triage",
            ExposureDossiers = new List<ImpactExposureDossier>()
        });
        db.SimulationStrategies.Add(new SimulationStrategy
        {
            IncidentId = "INC-TEST",
            StrategyId = "STRAT-TEST",
            StrategyNumber = 1,
            Title = "Test strategy",
            CategoryTag = "Test",
            Description = "Test",
            IsRecommended = true,
            EstimatedOutlay = outlay,
            ExpectedSlaOutcome = "Preserved",
            DeliveryMargin = "+10m",
            RequiredApprovalTier = "Tier 1"
        });
        db.SaveChanges();
        return (db, new PolicyService(db));
    }

    [Theory]
    [InlineData(25000, "Tier 1 Auto-Approved")]
    [InlineData(25001, "Tier 2")]
    [InlineData(50001, "Tier 3")]
    [InlineData(100001, "Tier 4")]
    public async Task Cost_thresholds_resolve_expected_approval_tier(decimal outlay, string expected)
    {
        var context = CreateContext(outlay);
        await using var db = context.Db;
        var result = await context.Service.EvaluatePolicyAsync("INC-TEST", "STRAT-TEST");
        Assert.Contains(expected, result.RequiredApprovalTier);
    }
}
