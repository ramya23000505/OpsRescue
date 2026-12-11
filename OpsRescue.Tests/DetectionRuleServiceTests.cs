using Microsoft.EntityFrameworkCore;
using OpsRescue.Data;
using OpsRescue.Models;
using OpsRescue.Services;

namespace OpsRescue.Tests;

public sealed class DetectionRuleServiceTests
{
    [Fact]
    public async Task EvaluateAsync_matches_keywords_case_insensitively_and_escalates_severity()
    {
        await using var context = CreateContext();
        context.DetectionRules.Add(new DetectionRule
        {
            RuleCode = "TEMP-EXCURSION",
            Name = "Temperature excursion",
            Description = "Cold-chain temperature alert",
            Scope = "Cold chain",
            ThresholdLabel = "+8C",
            KeywordsCsv = "temperature, compressor",
            DefaultSeverity = "P1 CRITICAL",
            IsActive = true,
            UpdatedAt = DateTime.UtcNow
        });
        await context.SaveChangesAsync();

        var result = await new DetectionRuleService(context).EvaluateAsync(
            "Temperature excursion", "General cargo", "NH-544", "P3 MEDIUM");

        Assert.NotNull(result);
        Assert.Equal("TEMP-EXCURSION", result!.RuleCode);
        Assert.Equal("P1 CRITICAL", result.Severity);
        Assert.False(result.IsPaused);
    }

    [Fact]
    public async Task EvaluateAsync_returns_manual_paused_match_when_only_matching_rule_is_inactive()
    {
        await using var context = CreateContext();
        context.DetectionRules.Add(new DetectionRule
        {
            RuleCode = "ROAD-CLOSURE",
            Name = "Road closure",
            Description = "Route disruption",
            Scope = "Route",
            ThresholdLabel = "Closure",
            KeywordsCsv = "road closure, blocked",
            DefaultSeverity = "P2 HIGH",
            IsActive = false,
            UpdatedAt = DateTime.UtcNow
        });
        await context.SaveChangesAsync();

        var result = await new DetectionRuleService(context).EvaluateAsync(
            "Road closure reported", "General cargo", "NH-44", "P3 MEDIUM");

        Assert.NotNull(result);
        Assert.Equal("MANUAL (Rule Paused)", result!.RuleCode);
        Assert.Equal("P3 MEDIUM", result.Severity);
        Assert.True(result.IsPaused);
    }

    private static AppDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase($"detection-rules-{Guid.NewGuid():N}")
            .Options;
        return new AppDbContext(options);
    }
}
