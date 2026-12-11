using Microsoft.EntityFrameworkCore;
using OpsRescue.Data;
using OpsRescue.Models;
using OpsRescue.Services;

namespace OpsRescue.Tests;

public sealed class OperationalServicesTests
{
    [Fact]
    public async Task Impact_analysis_sums_blast_radius_and_exposure_value()
    {
        await using var db = CreateContext();
        db.Incidents.Add(new Incident
        {
            IncidentId = "INC-IMPACT",
            IncidentType = "Route disruption",
            RootCause = "Closure",
            Severity = "P2 HIGH",
            Status = "Active Triage",
            CargoValue = 125000m,
            LiquidatedPenalty = 25000m,
            RemainingSlaBufferMinutes = 90,
            BlastRadius = new ImpactBlastRadius { IncidentId = "INC-IMPACT", RootIncidents = 1, Shipments = 2, PurchaseOrders = 3, Consignees = 4 },
            ExposureDossiers = new List<ImpactExposureDossier>
            {
                new() { IncidentId = "INC-IMPACT", EntityId = "C-1", EntityName = "Consignee", Tier = "Tier 1", RiskLevel = "High", Location = "Chennai", PoReference = "PO-1", ValueAtRisk = 125000m, BufferRemainingMinutes = 90 }
            }
        });
        await db.SaveChangesAsync();

        var result = await new ImpactAnalysisService(db).GetImpactAnalysisByIncidentIdAsync(" inc-impact ");

        Assert.NotNull(result);
        Assert.Equal(10, result!.TotalBlastRadius);
        Assert.Equal(150000m, result.ContractualRevenueRisk);
        Assert.Equal(1, result.AffectedCustomerAccounts);
    }

    [Fact]
    public async Task Sla_risk_analysis_orders_trends_and_formats_buffer()
    {
        await using var db = CreateContext();
        db.SlaRiskAssessments.Add(new SlaRiskAssessment
        {
            IncidentId = "INC-SLA",
            ShipmentId = "SHP-1",
            Route = "NH-44",
            Severity = "P1 CRITICAL",
            BreachProbability = 82m,
            RiskTier = "Critical Risk",
            TimeToSlaBreachMinutes = 90,
            FinancialExposure = 125000m,
            TrendPoints = new List<SlaTrendPoint>
            {
                new() { IncidentId = "INC-SLA", SortOrder = 2, TimeLabel = "+30 min", BreachCurveProbability = 90m },
                new() { IncidentId = "INC-SLA", SortOrder = 1, TimeLabel = "Now", BreachCurveProbability = 82m }
            },
            ContributingFactors = new List<SlaContributingFactor>(),
            ShipmentContext = new SlaShipmentContext { IncidentId = "INC-SLA", Consignee = "Consignee", MasterSla = "90 minutes" }
        });
        await db.SaveChangesAsync();

        var result = await new SlaRiskService(db).GetSlaRiskAnalysisByIncidentIdAsync("inc-sla");

        Assert.NotNull(result);
        Assert.Equal("1h 30m", result!.TimeToSlaBreachFormatted);
        Assert.Equal("₹ 1.25L", result.FinancialExposureFormatted);
        Assert.Equal(new[] { "Now", "+30 min" }, result.BreachProbabilityTrend.Select(point => point.TimeLabel));
    }

    [Fact]
    public async Task Recovery_simulation_orders_strategies_and_uses_recommended_path()
    {
        await using var db = CreateContext();
        db.IncidentSimulations.Add(new IncidentSimulation
        {
            IncidentId = "INC-SIM",
            ShipmentId = "SHP-1",
            RecommendedStrategyId = "STRAT-2",
            RecommendationSummary = "Use the fastest path.",
            Strategies = new List<SimulationStrategy>
            {
                new() { IncidentId = "INC-SIM", StrategyId = "STRAT-2", StrategyNumber = 2, Title = "Fast", IsRecommended = true, EstimatedOutlay = 100m, LiquidatedDamagesImpact = 500m, IsDamagesAvoided = true },
                new() { IncidentId = "INC-SIM", StrategyId = "STRAT-1", StrategyNumber = 1, Title = "Slow", IsRecommended = false, EstimatedOutlay = 50m }
            }
        });
        await db.SaveChangesAsync();

        var result = await new RecoverySimulationService(db).GetSimulationStrategiesByIncidentIdAsync("inc-sim");

        Assert.NotNull(result);
        Assert.Equal(new[] { "STRAT-1", "STRAT-2" }, result!.Strategies.Select(strategy => strategy.StrategyId));
        Assert.Contains("Strategy 2 - Fast", result.OptimizationEngineHeadline);
        Assert.Equal("₹ 400 Net Benefit", result.TradeoffSummary.NetBenefitFormatted);
    }

    [Fact]
    public async Task Execution_status_normalizes_incident_id_and_returns_latest_execution()
    {
        await using var db = CreateContext();
        db.Incidents.Add(new Incident { IncidentId = "INC-EXEC", IncidentType = "Test", RootCause = "Test", Severity = "P2 HIGH", Status = "Dispatched" });
        db.RecoveryExecutions.Add(new RecoveryExecution
        {
            ExecutionId = "EXEC-1",
            IncidentId = "INC-EXEC",
            StrategyId = "STRAT-1",
            StrategyName = "Priority Recovery",
            DispatchedAt = DateTime.UtcNow,
            Status = "Dispatched",
            AssignedPartner = "Partner",
            VehicleId = "TRK-1",
            CurrentLocation = "Corridor"
        });
        await db.SaveChangesAsync();

        var service = new ExecutionService(db, null!, null!, null!, null!);
        var result = await service.GetExecutionStatusAsync(" inc-exec ");

        Assert.NotNull(result);
        Assert.Equal("EXEC-1", result!.ExecutionId);
        Assert.Equal("Dispatched", result.Status);
    }

    [Fact]
    public async Task Trust_score_detail_calculates_absolute_variance_and_strategy_title()
    {
        await using var db = CreateContext();
        db.SimulationStrategies.Add(new SimulationStrategy { IncidentId = "INC-TRUST", StrategyId = "STRAT-1", StrategyNumber = 1, Title = "Priority Recovery" });
        db.AccountabilityTrustScores.Add(new AccountabilityTrustScore
        {
            IncidentId = "INC-TRUST",
            RecoveryStrategyId = "STRAT-1",
            PredictedRecoveryTimeMins = 40,
            ActualRecoveryTimeMins = 55,
            TrustScorePct = 96.5m,
            PredictionAccuracyGrade = "A",
            VarianceReason = "Traffic",
            EvaluatedAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync();

        var result = await new TrustScoreService(db).GetTrustScoreByIncidentAsync("inc-trust");

        Assert.NotNull(result);
        Assert.Equal("Priority Recovery", result!.StrategyTitle);
        Assert.Equal(15, result.VarianceMinutes);
        Assert.Equal(96.5m, result.TrustScorePct);
    }

    private static AppDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase($"operational-services-{Guid.NewGuid():N}")
            .Options;
        return new AppDbContext(options);
    }
}
