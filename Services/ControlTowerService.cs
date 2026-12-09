using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Distributed;
using OpsRescue.Data;
using OpsRescue.DTOs;
using OpsRescue.Interface;
using System.Text.Json;

namespace OpsRescue.Services
{
    public class ControlTowerService : IControlTowerService
    {
        private readonly AppDbContext _context;
        private readonly IDistributedCache _cache;

        public ControlTowerService(AppDbContext context, IDistributedCache cache)
        {
            _context = context;
            _cache = cache;
        }

        public async Task<ControlTowerDashboardDto> GetDashboardOverviewAsync()
        {
            var cached = await _cache.GetStringAsync("opsrescue:controltower:dashboard");
            if (!string.IsNullOrWhiteSpace(cached))
            {
                var cachedDashboard = JsonSerializer.Deserialize<ControlTowerDashboardDto>(cached);
                if (cachedDashboard != null) return cachedDashboard;
            }
            var incidents = await _context.Incidents
                .AsNoTracking()
                .Include(i => i.BlastRadius)
                .Include(i => i.ExposureDossiers)
                .OrderBy(i => i.RemainingSlaBufferMinutes)
                .ToListAsync();

            var executions = await _context.RecoveryExecutions
                .AsNoTracking()
                .ToListAsync();

            var trustScores = await _context.AccountabilityTrustScores
                .AsNoTracking()
                .ToListAsync();

            var criticalCount = incidents.Count(i => i.Severity.Contains("CRITICAL", StringComparison.OrdinalIgnoreCase));
            var highCount = incidents.Count(i => i.Severity.Contains("HIGH", StringComparison.OrdinalIgnoreCase));
            var imminentSla = incidents.Count(i => i.RemainingSlaBufferMinutes <= 30);
            var totalRevenueAtRisk = incidents.Sum(i => i.LiquidatedPenalty);

            var pendingApprovals = incidents.Count(i => i.Status.Equals("Pending Approval", StringComparison.OrdinalIgnoreCase) || i.Status.Equals("Action Required", StringComparison.OrdinalIgnoreCase));
            var activeExecutions = executions.Count(e => e.Status.Equals("Dispatched", StringComparison.OrdinalIgnoreCase) || e.Status.Equals("Rendezvous", StringComparison.OrdinalIgnoreCase));

            decimal avgTrust = trustScores.Any() ? trustScores.Average(t => t.TrustScorePct) : 96.4m;

            var liveDisruptions = incidents.Select(i =>
            {
                var blast = i.BlastRadius;
                int blastCount = blast != null
                    ? (blast.RootIncidents + blast.Shipments + blast.PurchaseOrders + blast.Consignees)
                    : (1 + i.ExposureDossiers.Count);

                var primaryCarrier = i.ExposureDossiers.FirstOrDefault()?.AssignedCarrier ?? "TransExpress Logistics";

                return new ControlTowerIncidentItemDto
                {
                    IncidentId = i.IncidentId,
                    IncidentType = i.IncidentType,
                    Severity = i.Severity,
                    Status = i.Status,
                    RemainingSlaBufferMinutes = i.RemainingSlaBufferMinutes,
                    RemainingSlaBufferFormatted = $"{i.RemainingSlaBufferMinutes} mins",
                    LiquidatedPenaltyFormatted = FormatCurrency(i.LiquidatedPenalty),
                    TotalBlastRadius = blastCount,
                    AffectedConsignees = i.ExposureDossiers.Count,
                    AssignedCarrier = primaryCarrier,
                    CreatedAt = i.CreatedAt
                };
            }).ToList();

            var fleet = executions
                .OrderByDescending(e => e.DispatchedAt)
                .Take(3)
                .Select(e => new FleetReadinessDto
                {
                    PartnerName = e.AssignedPartner,
                    VehicleId = e.VehicleId,
                    Location = e.CurrentLocation,
                    Status = $"{e.Status} ({e.IncidentId})",
                    Specialization = e.StrategyName,
                    EtaToCorridor = e.Status.Equals("Rendezvous", StringComparison.OrdinalIgnoreCase) ? "0 mins" : "12 mins"
                })
                .ToList();

            if (!fleet.Any())
            {
                var partners = await _context.DeliveryPartnerProfiles
                    .AsNoTracking()
                    .Include(p => p.User)
                    .Take(3)
                    .ToListAsync();

                fleet = partners.Select(p => new FleetReadinessDto
                {
                    PartnerName = p.User != null ? $"{p.CompanyName} ({p.User.FirstName} {p.User.LastName})" : p.CompanyName,
                    VehicleId = p.VehicleNumber,
                    Location = p.OperatingLocation,
                    Status = "Standby Ready",
                    Specialization = "Partner Fleet Unit",
                    EtaToCorridor = "15 mins"
                }).ToList();
            }

            var slaDistribution = new SlaRiskDistributionDto
            {
                CriticalBreachRisk = incidents.Count(i => i.RemainingSlaBufferMinutes <= 35),
                ElevatedRisk = incidents.Count(i => i.RemainingSlaBufferMinutes > 35 && i.RemainingSlaBufferMinutes <= 90),
                ManagedRisk = incidents.Count(i => i.RemainingSlaBufferMinutes > 90)
            };

            var dashboard = new ControlTowerDashboardDto
            {
                Kpis = new ControlTowerKpisDto
                {
                    TotalActiveDisruptions = incidents.Count,
                    CriticalP1Count = criticalCount,
                    HighP2Count = highCount,
                    ImminentSlaBreachesCount = imminentSla,
                    TotalRevenueAtRisk = totalRevenueAtRisk,
                    TotalRevenueAtRiskFormatted = FormatCurrency(totalRevenueAtRisk),
                    PendingApprovalsCount = pendingApprovals,
                    ActiveRecoveriesCount = activeExecutions,
                    AverageTrustScorePct = Math.Round(avgTrust, 1)
                },
                LiveDisruptions = liveDisruptions,
                FleetReadiness = fleet,
                SlaDistribution = slaDistribution,
                SystemStatus = new SystemStatusDto
                {
                    OperationalMode = "Active Governed Intelligence",
                    SignalRHubStatus = "Connected (Broadcasting)",
                    ActiveCausalEngine = "Online (v2.4)",
                    LastSyncedAt = DateTime.UtcNow
                }
            };
            await _cache.SetStringAsync("opsrescue:controltower:dashboard", JsonSerializer.Serialize(dashboard), new DistributedCacheEntryOptions { AbsoluteExpirationRelativeToNow = TimeSpan.FromSeconds(45) });
            return dashboard;
        }

        public async Task<LiveDeliveryMapResponseDto> GetLiveMapAsync()
        {
            var incidents = await _context.Incidents
                .AsNoTracking()
                .Include(i => i.ExposureDossiers)
                .Include(i => i.RecoveryExecutions)
                .Include(i => i.SlaRiskAssessment)
                    .ThenInclude(s => s!.ShipmentContext)
                .OrderBy(i => i.RemainingSlaBufferMinutes)
                .ToListAsync();

            var deliveries = incidents.Select(i =>
            {
                var sla = i.SlaRiskAssessment;
                var ctx = sla?.ShipmentContext;
                var routeLabel = sla?.Route ?? "Chennai → Bengaluru · NH-48";
                var shipmentId = sla?.ShipmentId ?? $"SHP-{i.Id + 1040}";
                var latestExec = i.RecoveryExecutions
                    .OrderByDescending(e => e.DispatchedAt)
                    .FirstOrDefault();

                var geo = ResolveCorridorGeometry(i.IncidentId, routeLabel, i.Status, latestExec);
                bool isCritical = i.Severity.Contains("CRITICAL", StringComparison.OrdinalIgnoreCase)
                               || i.Severity.Contains("P1", StringComparison.OrdinalIgnoreCase);

                var carrier = i.ExposureDossiers.FirstOrDefault()?.AssignedCarrier
                    ?? i.IncidentId switch
                    {
                        "INC-1001" => "BlueDart Express",
                        "INC-1002" => "SafeMove Logistics",
                        "INC-1003" => "NorthStar Freight",
                        "INC-1004" => "BlueDart Express",
                        "INC-1005" => "TransExpress Logistics",
                        _ => "TransExpress Fleet"
                    };

                return new LiveMapDeliveryDto
                {
                    IncidentId = i.IncidentId,
                    ShipmentId = shipmentId,
                    Title = i.IncidentType,
                    RouteLabel = routeLabel,
                    OriginName = geo.OriginName,
                    DestinationName = geo.DestinationName,
                    Severity = i.Severity,
                    Status = i.Status,
                    IsCritical = isCritical,
                    RemainingSlaBufferMinutes = i.RemainingSlaBufferMinutes,
                    SlaBufferFormatted = sla?.RemainingBufferBadge ?? $"{i.RemainingSlaBufferMinutes} mins",
                    RevenueAtRiskFormatted = FormatCurrency(i.CargoValue + i.LiquidatedPenalty),
                    VehicleId = ctx?.AssignedVehicle ?? latestExec?.VehicleId ?? "KA-01-HH-9912",
                    Carrier = carrier,
                    TemperatureStatus = ctx?.TemperatureStatus ?? "Telemetry Monitored",
                    ProgressPercent = geo.ProgressPercent,
                    OriginCoords = geo.OriginCoords,
                    DestinationCoords = geo.DestinationCoords,
                    CurrentCoords = geo.CurrentCoords,
                    RouteCoordinates = geo.RouteCoordinates,
                    ActiveRecovery = latestExec == null ? null : new LiveMapRecoveryUnitDto
                    {
                        ExecutionId = latestExec.ExecutionId,
                        StrategyName = latestExec.StrategyName,
                        AssignedPartner = latestExec.AssignedPartner,
                        VehicleId = latestExec.VehicleId,
                        CurrentLocation = latestExec.CurrentLocation,
                        Status = latestExec.Status,
                        EtaFormatted = latestExec.EstimatedRendezvousAt?.ToString("hh:mm tt") ?? "18 mins",
                        Coords = geo.RecoveryCoords
                    }
                };
            }).ToList();

            return new LiveDeliveryMapResponseDto
            {
                TotalTracked = deliveries.Count,
                CriticalCount = deliveries.Count(d => d.IsCritical),
                InRecoveryCount = deliveries.Count(d => d.ActiveRecovery != null || d.Status.Equals("Mitigating", StringComparison.OrdinalIgnoreCase) || d.Status.Equals("Dispatched", StringComparison.OrdinalIgnoreCase)),
                SyncedAt = DateTime.UtcNow,
                Deliveries = deliveries
            };
        }

        private static readonly Dictionary<string, (string Name, double[] Coords)> KnownHubs = new(StringComparer.OrdinalIgnoreCase)
        {
            ["chennai"] = ("Chennai Hub", new[] { 80.2707, 13.0827 }),
            ["bengaluru"] = ("Bengaluru Hub", new[] { 77.5946, 12.9716 }),
            ["bangalore"] = ("Bengaluru Hub", new[] { 77.5946, 12.9716 }),
            ["blr"] = ("Bengaluru Hub", new[] { 77.5946, 12.9716 }),
            ["mumbai"] = ("Mumbai Port", new[] { 72.8777, 19.0760 }),
            ["pune"] = ("Pune Hub", new[] { 73.8567, 18.5204 }),
            ["delhi"] = ("Delhi Hub", new[] { 77.2090, 28.6139 }),
            ["jaipur"] = ("Jaipur Hub", new[] { 75.7873, 26.9124 }),
            ["coimbatore"] = ("Coimbatore Hub", new[] { 76.9558, 11.0168 }),
            ["vizag"] = ("Visakhapatnam", new[] { 83.2185, 17.6868 }),
            ["visakhapatnam"] = ("Visakhapatnam", new[] { 83.2185, 17.6868 }),
            ["hyderabad"] = ("Hyderabad Hub", new[] { 78.4867, 17.3850 }),
            ["nashik"] = ("Nashik Hub", new[] { 73.7898, 19.9975 }),
            ["salem"] = ("Salem Hub", new[] { 78.1460, 11.6643 }),
            ["hosur"] = ("Hosur Hub", new[] { 77.8253, 12.7409 }),
            ["vijayawada"] = ("Vijayawada", new[] { 80.6480, 16.5062 })
        };

        private static (string OriginName, string DestinationName, double[] OriginCoords, double[] DestinationCoords, double[] CurrentCoords, double[] RecoveryCoords, double ProgressPercent, List<double[]> RouteCoordinates)
            ResolveCorridorGeometry(string incidentId, string routeLabel, string status, Models.RecoveryExecution? exec)
        {
            if (incidentId == "INC-1001" || routeLabel.Contains("Chennai", StringComparison.OrdinalIgnoreCase) && routeLabel.Contains("Bengaluru", StringComparison.OrdinalIgnoreCase))
            {
                var pts = new List<double[]>
                {
                    new[] { 80.2707, 13.0827 }, // Chennai
                    new[] { 79.1325, 12.9165 }, // Vellore
                    new[] { 78.7376, 12.7409 }, // NH-48 KM 142.4
                    new[] { 77.8253, 12.7409 }, // Hosur
                    new[] { 77.5946, 12.9716 }  // Bengaluru
                };
                return ("Chennai Hub", "Bengaluru Hub", pts[0], pts[^1], pts[2], new[] { 78.15, 12.74 }, 56, pts);
            }

            if (incidentId == "INC-1002" || (routeLabel.Contains("Mumbai", StringComparison.OrdinalIgnoreCase) && routeLabel.Contains("Pune", StringComparison.OrdinalIgnoreCase)))
            {
                var pts = new List<double[]>
                {
                    new[] { 72.8777, 19.0760 }, // Mumbai
                    new[] { 73.1300, 18.8800 }, // Khalapur
                    new[] { 73.4062, 18.7557 }, // Lonavala Ghat
                    new[] { 73.8567, 18.5204 }  // Pune
                };
                return ("Mumbai Port", "Pune Hub", pts[0], pts[^1], pts[2], new[] { 73.25, 18.82 }, 52, pts);
            }

            if (incidentId == "INC-1003" || (routeLabel.Contains("Delhi", StringComparison.OrdinalIgnoreCase) && routeLabel.Contains("Jaipur", StringComparison.OrdinalIgnoreCase)))
            {
                var pts = new List<double[]>
                {
                    new[] { 77.2090, 28.6139 }, // Delhi
                    new[] { 76.8200, 28.0500 }, // NH-48 Plaza 03
                    new[] { 76.3100, 27.5500 }, // Behror
                    new[] { 75.7873, 26.9124 }  // Jaipur
                };
                return ("Delhi Hub", "Jaipur Hub", pts[0], pts[^1], pts[1], new[] { 76.62, 27.85 }, 38, pts);
            }

            if (incidentId == "INC-1004" || (routeLabel.Contains("BLR", StringComparison.OrdinalIgnoreCase) && routeLabel.Contains("Coimbatore", StringComparison.OrdinalIgnoreCase)))
            {
                var pts = new List<double[]>
                {
                    new[] { 77.5946, 12.9716 }, // BLR
                    new[] { 77.8253, 12.7409 }, // Hosur
                    new[] { 78.1460, 11.6643 }, // Salem NH-544
                    new[] { 77.4500, 11.2700 }, // Avinashi
                    new[] { 76.9558, 11.0168 }  // Coimbatore
                };
                return ("Bengaluru Hub", "Coimbatore Hub", pts[0], pts[^1], pts[2], new[] { 77.98, 11.55 }, 62, pts);
            }

            if (incidentId == "INC-1005" || (routeLabel.Contains("Vizag", StringComparison.OrdinalIgnoreCase) && routeLabel.Contains("Hyderabad", StringComparison.OrdinalIgnoreCase)))
            {
                var pts = new List<double[]>
                {
                    new[] { 83.2185, 17.6868 }, // Vizag
                    new[] { 81.8040, 17.0005 }, // Rajahmundry
                    new[] { 80.6480, 16.5062 }, // Vijayawada
                    new[] { 78.4867, 17.3850 }  // Hyderabad
                };
                return ("Visakhapatnam", "Hyderabad Hub", pts[0], pts[^1], pts[2], new[] { 79.95, 16.92 }, 58, pts);
            }

            // Dynamic fallback for manually declared incidents or simulated anomalies
            var matched = KnownHubs
                .Where(kv => routeLabel.Contains(kv.Key, StringComparison.OrdinalIgnoreCase))
                .Select(kv => kv.Value)
                .DistinctBy(v => v.Name)
                .ToList();

            var origin = matched.Count >= 1 ? matched[0] : ("Bengaluru Hub", new[] { 77.5946, 12.9716 });
            var dest = matched.Count >= 2 ? matched[1] : ("Chennai Hub", new[] { 80.2707, 13.0827 });

            var progress = status.Equals("Resolved", StringComparison.OrdinalIgnoreCase) ? 100.0
                : exec != null ? 68.0 : 45.0;

            var midLng = origin.Item2[0] + (dest.Item2[0] - origin.Item2[0]) * (progress / 100.0);
            var midLat = origin.Item2[1] + (dest.Item2[1] - origin.Item2[1]) * (progress / 100.0);
            var recLng = origin.Item2[0] + (dest.Item2[0] - origin.Item2[0]) * 0.55;
            var recLat = origin.Item2[1] + (dest.Item2[1] - origin.Item2[1]) * 0.55;

            return (
                origin.Item1,
                dest.Item1,
                origin.Item2,
                dest.Item2,
                new[] { Math.Round(midLng, 4), Math.Round(midLat, 4) },
                new[] { Math.Round(recLng, 4), Math.Round(recLat, 4) },
                progress,
                new List<double[]> { origin.Item2, new[] { Math.Round(midLng, 4), Math.Round(midLat, 4) }, dest.Item2 }
            );
        }

        private static string FormatCurrency(decimal amount)
        {
            if (amount >= 10000000m)
            {
                var cr = amount / 10000000m;
                return $"₹ {cr:0.##} Cr";
            }
            if (amount >= 100000m)
            {
                var lakhs = amount / 100000m;
                return $"₹ {lakhs:0.##} Lakhs";
            }
            return $"₹ {amount:N0}";
        }
    }
}
