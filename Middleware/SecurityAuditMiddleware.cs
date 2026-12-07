using System.Security.Claims;

namespace OpsRescue.Middleware
{
    public sealed class SecurityAuditMiddleware
    {
        private readonly RequestDelegate _next;
        private readonly ILogger<SecurityAuditMiddleware> _logger;

        public SecurityAuditMiddleware(RequestDelegate next, ILogger<SecurityAuditMiddleware> logger)
        {
            _next = next;
            _logger = logger;
        }

        public async Task InvokeAsync(HttpContext context)
        {
            if (!context.Request.Path.StartsWithSegments("/api") || !IsStateChangingMethod(context.Request.Method))
            {
                await _next(context);
                return;
            }

            var actorId = context.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "anonymous";
            var role = context.User.FindFirstValue(ClaimTypes.Role) ?? "anonymous";
            var endpoint = context.GetEndpoint()?.DisplayName ?? "unmatched-api-endpoint";
            var statusCode = StatusCodes.Status500InternalServerError;

            try
            {
                await _next(context);
                statusCode = context.Response.StatusCode;
            }
            finally
            {
                _logger.LogInformation(
                    "API security audit: Method={Method}, Endpoint={Endpoint}, ActorId={ActorId}, Role={Role}, StatusCode={StatusCode}.",
                    context.Request.Method,
                    endpoint,
                    actorId,
                    role,
                    statusCode);
            }
        }

        private static bool IsStateChangingMethod(string method) =>
            HttpMethods.IsPost(method) ||
            HttpMethods.IsPut(method) ||
            HttpMethods.IsPatch(method) ||
            HttpMethods.IsDelete(method);
    }
}
