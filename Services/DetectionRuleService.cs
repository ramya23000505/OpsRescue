using Microsoft.EntityFrameworkCore;
using OpsRescue.Data;
using OpsRescue.DTOs;
using OpsRescue.Models;

namespace OpsRescue.Services;

public sealed record DetectionRuleMatch(string RuleCode, string Severity, bool IsPaused);

public interface IDetectionRuleService
{
    Task<List<DetectionRule>> GetAllAsync(CancellationToken cancellationToken = default);
    Task<DetectionRuleMatch?> EvaluateAsync(string title, string cargo, string route, string requestedSeverity, CancellationToken cancellationToken = default);
}

public sealed class DetectionRuleService : IDetectionRuleService
{
    private readonly AppDbContext _context;

    public DetectionRuleService(AppDbContext context) => _context = context;

    public Task<List<DetectionRule>> GetAllAsync(CancellationToken cancellationToken = default) =>
        _context.DetectionRules.AsNoTracking().OrderBy(rule => rule.RuleCode).ToListAsync(cancellationToken);

    public async Task<DetectionRuleMatch?> EvaluateAsync(string title, string cargo, string route, string requestedSeverity, CancellationToken cancellationToken = default)
    {
        var text = $"{title} {cargo} {route}".ToLowerInvariant();
        var rules = await _context.DetectionRules.AsNoTracking().ToListAsync(cancellationToken);
        var matches = rules.Where(rule => SplitKeywords(rule.KeywordsCsv).Any(text.Contains)).OrderByDescending(rule => SeverityRank(rule.DefaultSeverity)).ToList();
        if (matches.Count == 0) return null;

        var active = matches.FirstOrDefault(rule => rule.IsActive);
        if (active is null)
        {
            var paused = matches[0];
            return new DetectionRuleMatch("MANUAL (Rule Paused)", requestedSeverity, true);
        }

        var severity = SeverityRank(requestedSeverity) < SeverityRank(active.DefaultSeverity)
            ? active.DefaultSeverity
            : requestedSeverity;
        return new DetectionRuleMatch(active.RuleCode, severity, false);
    }

    private static IEnumerable<string> SplitKeywords(string csv) =>
        csv.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
           .Select(keyword => keyword.ToLowerInvariant())
           .Where(keyword => keyword.Length >= 2);

    private static int SeverityRank(string severity)
    {
        var normalized = severity.ToUpperInvariant();
        if (normalized.Contains("P1") || normalized.Contains("CRITICAL")) return 4;
        if (normalized.Contains("P2") || normalized.Contains("HIGH")) return 3;
        if (normalized.Contains("P3") || normalized.Contains("MEDIUM")) return 2;
        if (normalized.Contains("P4") || normalized.Contains("LOW")) return 1;
        return 0;
    }
}
