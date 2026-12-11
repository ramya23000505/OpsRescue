using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using OpsRescue.Data;
using OpsRescue.DTOs;
using OpsRescue.Interface;
using OpsRescue.Middleware;
using OpsRescue.Models;
using OpsRescue.Repository;
using OpsRescue.Services;
using OpsRescue.Services.AI;
using OpsRescue.Services.Messaging;
using System.Net;
using System.Security.Claims;
using System.Threading.RateLimiting;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

// Database connection: prefer DB_Connect, then the standard configuration
// environment variable ConnectionStrings__DefaultConnection.
var connectionString = Environment.GetEnvironmentVariable("DB_Connect");
if (string.IsNullOrWhiteSpace(connectionString))
{
    connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
}

if (string.IsNullOrWhiteSpace(connectionString))
{
    throw new InvalidOperationException("Database connection string is missing.");
}

// MySQL Configuration
builder.Services.AddDbContext<AppDbContext>(options =>
{
    options.UseMySql(
        connectionString,
        ServerVersion.AutoDetect(connectionString),
        mySqlOptions => mySqlOptions.EnableRetryOnFailure());
});

// JWT Authentication
var jwtKey = Environment.GetEnvironmentVariable("JWT_KEY");
if (string.IsNullOrWhiteSpace(jwtKey))
{
    jwtKey = builder.Configuration["Jwt:Key"];
}

if (string.IsNullOrWhiteSpace(jwtKey) || Encoding.UTF8.GetByteCount(jwtKey) < 32)
{
    throw new InvalidOperationException("JWT_KEY/Jwt:Key must be configured and contain at least 32 UTF-8 bytes.");
}

var jwtIssuer = builder.Configuration["Jwt:Issuer"];
var jwtAudience = builder.Configuration["Jwt:Audience"];
if (string.IsNullOrWhiteSpace(jwtIssuer) || string.IsNullOrWhiteSpace(jwtAudience))
{
    throw new InvalidOperationException("Jwt:Issuer and Jwt:Audience must both be configured.");
}

var previousJwtKeys = (Environment.GetEnvironmentVariable("JWT_PREVIOUS_KEYS") ?? string.Empty)
    .Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
if (previousJwtKeys.Any(key => Encoding.UTF8.GetByteCount(key) < 32))
{
    throw new InvalidOperationException("Every key in JWT_PREVIOUS_KEYS must contain at least 32 UTF-8 bytes.");
}
var jwtValidationKeys = new[] { jwtKey }
    .Concat(previousJwtKeys)
    .Distinct(StringComparer.Ordinal)
    .Select(key => new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)))
    .ToArray();

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            RequireSignedTokens = true,
            RequireExpirationTime = true,
            ValidAlgorithms = new[] { SecurityAlgorithms.HmacSha256 },
            ValidIssuer = jwtIssuer,
            ValidAudience = jwtAudience,
            IssuerSigningKeys = jwtValidationKeys,
            NameClaimType = ClaimTypes.Name,
            RoleClaimType = ClaimTypes.Role,
            ClockSkew = TimeSpan.Zero
        };

        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                var accessToken = context.Request.Query["access_token"].FirstOrDefault();
                if (!string.IsNullOrWhiteSpace(accessToken) &&
                    (context.HttpContext.Request.Path.StartsWithSegments(OpsRescue.Hubs.IncidentHub.HubPath) ||
                     context.HttpContext.Request.Path.StartsWithSegments(OpsRescue.Hubs.IncidentHub.ControlTowerHubPath)))
                {
                    context.Token = accessToken;
                }
                return Task.CompletedTask;
            }
        };
    });

builder.Services.AddAuthorization(options =>
{
    options.FallbackPolicy = new AuthorizationPolicyBuilder()
        .RequireAuthenticatedUser()
        .Build();
});

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, cancellationToken) =>
    {
        await context.HttpContext.Response.WriteAsJsonAsync(
            new { message = "Too many requests. Please try again later." },
            cancellationToken);
    };

    options.AddPolicy("login", context => RateLimitPartition.GetFixedWindowLimiter(
        GetClientRateLimitPartition(context),
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 10,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0,
            AutoReplenishment = true
        }));

    options.AddPolicy("registration", context => RateLimitPartition.GetFixedWindowLimiter(
        GetClientRateLimitPartition(context),
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 5,
            Window = TimeSpan.FromHours(1),
            QueueLimit = 0,
            AutoReplenishment = true
        }));

    options.AddPolicy("admin-account-creation", context => RateLimitPartition.GetFixedWindowLimiter(
        GetClientRateLimitPartition(context),
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 5,
            Window = TimeSpan.FromHours(1),
            QueueLimit = 0,
            AutoReplenishment = true
        }));
});

// Controllers and Swagger
builder.Services.AddControllers();
builder.Services.AddResponseCompression(options =>
{
    options.EnableForHttps = true;
    options.MimeTypes = Microsoft.AspNetCore.ResponseCompression.ResponseCompressionDefaults.MimeTypes
        .Concat(new[] { "application/json", "application/problem+json" });
});
var redisConnection = Environment.GetEnvironmentVariable("REDIS_CONNECTION")
    ?? builder.Configuration.GetConnectionString("Redis");
if (!string.IsNullOrWhiteSpace(redisConnection))
{
    builder.Services.AddStackExchangeRedisCache(options => options.Configuration = redisConnection);
}
else
{
    builder.Services.AddDistributedMemoryCache();
}
builder.Services.AddHttpClient("LlmAdvisory", client => client.Timeout = TimeSpan.FromSeconds(15));
builder.Services.AddSingleton<IRabbitMqEventPublisher, RabbitMqEventPublisher>();
builder.Services.AddHostedService<RabbitMqConsumerHostedService>();
builder.Services.AddScoped<ILlmAdvisoryService, LlmAdvisoryService>();
builder.Services.AddHsts(options => options.MaxAge = TimeSpan.FromDays(365));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(opt =>
{
    opt.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "OpsRescue API",
        Version = "v1",
        Description = "Interactive reference for the OpsRescue API, including authentication, incident operations, recovery workflows, and real-time updates."
    });

    opt.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Enter your JWT Token here (without typing 'Bearer')"
    });

    opt.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            new List<string>()
        }
    });
});

// CORS for browser clients and SignalR. Production must explicitly configure origins;
// the localhost defaults are intentionally limited to Development.
var corsOriginsEnvironment = Environment.GetEnvironmentVariable("CORS_ALLOWED_ORIGINS");
var allowedOrigins = !string.IsNullOrWhiteSpace(corsOriginsEnvironment)
    ? corsOriginsEnvironment.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
    : builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? Array.Empty<string>();

if (allowedOrigins.Length == 0 && builder.Environment.IsDevelopment())
{
    allowedOrigins = new[] { "http://localhost:5173", "https://localhost:5173" };
}

// The production frontend is currently hosted at this Vercel origin. Keep
// CORS_ALLOWED_ORIGINS as the preferred deployment setting, but avoid a
// silent browser-wide failure when Render has not yet received that variable.
if (allowedOrigins.Length == 0 && !builder.Environment.IsDevelopment())
{
    allowedOrigins = new[] { "https://ops-rescue.vercel.app" };
}

allowedOrigins = allowedOrigins.Select(origin =>
{
    if (!Uri.TryCreate(origin, UriKind.Absolute, out var uri) ||
        (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps) ||
        !string.IsNullOrEmpty(uri.UserInfo) || uri.AbsolutePath != "/" ||
        !string.IsNullOrEmpty(uri.Query) || !string.IsNullOrEmpty(uri.Fragment))
    {
        throw new InvalidOperationException($"Invalid CORS origin '{origin}'. Configure origins as explicit http(s) scheme + host + optional port, without paths or wildcards.");
    }

    return uri.GetLeftPart(UriPartial.Authority);
}).Distinct(StringComparer.OrdinalIgnoreCase).ToArray();

if (allowedOrigins.Length == 0 && !builder.Environment.IsDevelopment())
{
    throw new InvalidOperationException("Configure Cors:AllowedOrigins or CORS_ALLOWED_ORIGINS before starting outside Development.");
}

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
        policy.WithOrigins(allowedOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials());
});

builder.Services.AddSignalR();

// Dependency Injection
builder.Services.AddScoped<IAuthInterface, AuthService>();
builder.Services.AddScoped<IUserinterface, UserRepository>();
builder.Services.AddScoped<IPasswordHasher<User>, PasswordHasher<User>>();
builder.Services.AddScoped<IJwtService, JwtService>();
builder.Services.AddScoped<IDashboardRepository, DashboardRepository>();
builder.Services.AddScoped<IDashboardService, DashboardService>();
builder.Services.AddScoped<IImpactAnalysisService, ImpactAnalysisService>();
builder.Services.AddScoped<ISlaRiskService, SlaRiskService>();
builder.Services.AddScoped<IRecoverySimulationService, RecoverySimulationService>();
builder.Services.AddScoped<IIncidentService, IncidentService>();
builder.Services.AddScoped<IExecutionService, ExecutionService>();
builder.Services.AddScoped<IControlTowerService, ControlTowerService>();
builder.Services.AddScoped<IPolicyService, PolicyService>();
builder.Services.AddScoped<ITrustScoreService, TrustScoreService>();
builder.Services.AddScoped<IDetectionRuleService, DetectionRuleService>();

var app = builder.Build();

var forwardedHeadersOptions = new ForwardedHeadersOptions
{
    ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto,
    ForwardLimit = 1
};
foreach (var proxy in builder.Configuration.GetSection("ForwardedHeaders:KnownProxies").Get<string[]>() ?? Array.Empty<string>())
{
    if (!IPAddress.TryParse(proxy, out var address))
    {
        throw new InvalidOperationException($"ForwardedHeaders:KnownProxies contains invalid IP address '{proxy}'.");
    }
    forwardedHeadersOptions.KnownProxies.Add(address);
}
foreach (var network in builder.Configuration.GetSection("ForwardedHeaders:KnownNetworks").Get<string[]>() ?? Array.Empty<string>())
{
    var parts = network.Split('/', 2, StringSplitOptions.TrimEntries);
    if (parts.Length != 2 || !IPAddress.TryParse(parts[0], out var networkAddress) ||
        !int.TryParse(parts[1], out var prefixLength) ||
        prefixLength < 0 || prefixLength > (networkAddress.AddressFamily == System.Net.Sockets.AddressFamily.InterNetwork ? 32 : 128))
	    {
	        throw new InvalidOperationException($"ForwardedHeaders:KnownNetworks contains invalid CIDR '{network}'.");
	    }
	    forwardedHeadersOptions.KnownNetworks.Add(new Microsoft.AspNetCore.HttpOverrides.IPNetwork(networkAddress, prefixLength));
}

app.UseForwardedHeaders(forwardedHeadersOptions);
app.UseResponseCompression();

// Cache only Swagger's stable static assets; keep the OpenAPI document uncached.
// Security headers are applied centrally. Swagger UI is development-only, so
// the restrictive document CSP is applied to non-development API responses.
app.Use(async (context, next) =>
{
    var requestPath = context.Request.Path.Value ?? string.Empty;
    var isSwaggerStaticAsset = requestPath.StartsWith("/swagger/", StringComparison.OrdinalIgnoreCase) &&
        (requestPath.EndsWith(".js", StringComparison.OrdinalIgnoreCase) ||
         requestPath.EndsWith(".css", StringComparison.OrdinalIgnoreCase) ||
         requestPath.EndsWith(".png", StringComparison.OrdinalIgnoreCase) ||
         requestPath.EndsWith(".svg", StringComparison.OrdinalIgnoreCase) ||
         requestPath.EndsWith(".ico", StringComparison.OrdinalIgnoreCase));

    context.Response.OnStarting(() =>
    {
        var headers = context.Response.Headers;
        if (isSwaggerStaticAsset)
        {
            headers.CacheControl = "public,max-age=86400";
        }

        headers["X-Content-Type-Options"] = "nosniff";
        headers["X-Frame-Options"] = "DENY";
        headers["Cross-Origin-Opener-Policy"] = "same-origin";
        headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
        if (!app.Environment.IsDevelopment())
        {
            headers["Content-Security-Policy"] = "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types 'none'";
        }

        return Task.CompletedTask;
    });

    await next();
});

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.DocumentTitle = "OpsRescue API Documentation";
        options.DocExpansion(Swashbuckle.AspNetCore.SwaggerUI.DocExpansion.None);
        options.EnableDeepLinking();
        options.DefaultModelsExpandDepth(-1);
        options.HeadContent = """
            <meta name="description" content="Interactive developer documentation for the OpsRescue API, covering authentication, incident operations, recovery workflows, and real-time updates." />
            <style>
              .swagger-ui .info .title small,
              .swagger-ui .info .title .version,
              .swagger-ui .info .title .version-stamp,
              .swagger-ui pre.version,
              .swagger-ui small,
              .swagger-ui .version-stamp,
              .swagger-ui .info .base-url,
              .swagger-ui .url,
              .swagger-ui .scheme-container,
              .swagger-ui .scheme-container label {
                color: #1f2937 !important;
              }
              .swagger-ui .scheme-container {
                background: #f8fafc !important;
                border: 1px solid #94a3b8 !important;
              }
              .swagger-ui pre.version,
              .swagger-ui small {
                background-color: #f8fafc !important;
              }
              .swagger-ui .btn.authorize {
                color: #ffffff !important;
                background: #14532d !important;
                border-color: #14532d !important;
              }
              .swagger-ui .btn.authorize svg {
                fill: #ffffff !important;
              }
            </style>
            <script>
              document.addEventListener("DOMContentLoaded", function () {
                var swaggerRoot = document.getElementById("swagger-ui");
                if (swaggerRoot) {
                  swaggerRoot.setAttribute("role", "main");
                  swaggerRoot.setAttribute("aria-label", "OpsRescue API documentation");
                }
              });
            </script>
            """;
    });
}

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler(errorApp =>
    {
        errorApp.Run(async context =>
        {
            var exceptionFeature = context.Features.Get<Microsoft.AspNetCore.Diagnostics.IExceptionHandlerFeature>();
            app.Logger.LogError(exceptionFeature?.Error, "Unhandled API exception. TraceId={TraceId}", context.TraceIdentifier);
            context.Response.StatusCode = StatusCodes.Status500InternalServerError;
            await context.Response.WriteAsJsonAsync(new
            {
                message = "The OpsRescue API encountered an internal error.",
                traceId = context.TraceIdentifier
            });
        });
    });
    app.UseHsts();
    app.Use(async (context, next) =>
    {
        if (!context.Request.Path.StartsWithSegments("/health") && !context.Request.IsHttps)
        {
            context.Response.StatusCode = StatusCodes.Status400BadRequest;
            await context.Response.WriteAsJsonAsync(new { message = "HTTPS is required." });
            return;
        }

        await next();
    });
}

app.UseRouting();
app.UseCors("AllowFrontend");
app.UseAuthentication();
app.UseRateLimiter();
app.UseMiddleware<SecurityAuditMiddleware>();
app.UseAuthorization();

app.MapControllers();
app.MapGet("/health", CheckDatabaseHealthAsync).AllowAnonymous();
app.MapHub<OpsRescue.Hubs.IncidentHub>(OpsRescue.Hubs.IncidentHub.HubPath);
app.MapHub<OpsRescue.Hubs.IncidentHub>(OpsRescue.Hubs.IncidentHub.ControlTowerHubPath);

if (args.Contains("--provision-admin", StringComparer.Ordinal))
{
    if (!string.Equals(
            Environment.GetEnvironmentVariable("OPSRESCUE_ENABLE_ADMIN_BOOTSTRAP"),
            "true",
            StringComparison.OrdinalIgnoreCase))
    {
        Console.Error.WriteLine("Initial Admin bootstrap is disabled. Enable OPSRESCUE_ENABLE_ADMIN_BOOTSTRAP=true for this one-time command only.");
        Environment.ExitCode = 2;
        return;
    }

    var password = Environment.GetEnvironmentVariable("OPSRESCUE_ADMIN_PASSWORD");
    if (string.IsNullOrWhiteSpace(password))
    {
        if (Console.IsInputRedirected)
        {
            Console.Error.WriteLine("Set OPSRESCUE_ADMIN_PASSWORD through a protected secret source when running non-interactively.");
            Environment.ExitCode = 2;
            return;
        }

        Console.Write("Initial Admin password (input hidden): ");
        password = ReadHiddenSecret();
    }

    var adminDto = new RegisterDto
    {
        FirstName = Environment.GetEnvironmentVariable("OPSRESCUE_ADMIN_FIRST_NAME") ?? string.Empty,
        LastName = Environment.GetEnvironmentVariable("OPSRESCUE_ADMIN_LAST_NAME") ?? string.Empty,
        Username = Environment.GetEnvironmentVariable("OPSRESCUE_ADMIN_USERNAME") ?? string.Empty,
        Email = Environment.GetEnvironmentVariable("OPSRESCUE_ADMIN_EMAIL") ?? string.Empty,
        PhoneNumber = Environment.GetEnvironmentVariable("OPSRESCUE_ADMIN_PHONE_NUMBER") ?? string.Empty,
        Password = password,
        Role = "Admin"
    };

    try
    {
        using var scope = app.Services.CreateScope();
        var authService = scope.ServiceProvider.GetRequiredService<IAuthInterface>();
        var createdUserId = await authService.ProvisionInitialAdminAsync(adminDto);
        Console.WriteLine($"Initial Admin account provisioned successfully (user ID {createdUserId}). Disable the bootstrap environment flag now.");
    }
    catch (Exception exception)
    {
        app.Logger.LogError("Initial Admin bootstrap failed. ExceptionType={ExceptionType}.", exception.GetType().Name);
        Console.Error.WriteLine("Initial Admin bootstrap failed. Review server logs; secret values are not displayed.");
        Environment.ExitCode = 1;
    }

    return;
}

app.Run();

static string GetClientRateLimitPartition(HttpContext context) =>
    context.Connection.RemoteIpAddress?.ToString() ?? "unknown";

static string ReadHiddenSecret()
{
    var secret = new StringBuilder();
    while (true)
    {
        var key = Console.ReadKey(intercept: true);
        if (key.Key == ConsoleKey.Enter)
            break;
        if (key.Key == ConsoleKey.Backspace)
        {
            if (secret.Length > 0)
                secret.Length--;
            continue;
        }
        if (!char.IsControl(key.KeyChar))
            secret.Append(key.KeyChar);
    }

    Console.WriteLine();
    return secret.ToString();
}

static async Task<IResult> CheckDatabaseHealthAsync(
    AppDbContext db,
    ILogger<Program> logger,
    CancellationToken cancellationToken)
{
    try
    {
        if (await db.Database.CanConnectAsync(cancellationToken))
        {
            return Results.Ok(new { status = "Healthy", database = "Available" });
        }
    }
    catch (Exception exception)
    {
        logger.LogWarning(exception, "Database readiness check failed.");
    }

    return Results.Json(
        new { status = "Unhealthy", database = "Unavailable" },
        statusCode: StatusCodes.Status503ServiceUnavailable);
}
