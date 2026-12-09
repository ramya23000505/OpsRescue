using System.Text.Json;
using RabbitMQ.Client;

namespace OpsRescue.Services.Messaging;

public sealed class RabbitMqEventPublisher : IRabbitMqEventPublisher, IDisposable
{
    private readonly IConfiguration _configuration;
    private readonly ILogger<RabbitMqEventPublisher> _logger;
    private readonly object _sync = new();
    private IConnection? _connection;
    private IModel? _channel;
    private bool _warned;

    public RabbitMqEventPublisher(IConfiguration configuration, ILogger<RabbitMqEventPublisher> logger)
    {
        _configuration = configuration;
        _logger = logger;
    }

    public Task PublishAsync(string eventType, object payload, CancellationToken cancellationToken = default)
    {
        var host = _configuration["RabbitMQ:HostName"] ?? Environment.GetEnvironmentVariable("RABBITMQ_HOST");
        if (string.IsNullOrWhiteSpace(host))
        {
            WarnOnce("RabbitMQ is not configured; SignalR and database persistence remain active.");
            return Task.CompletedTask;
        }

        try
        {
            lock (_sync)
            {
                EnsureChannel(host);
                var body = JsonSerializer.SerializeToUtf8Bytes(new { eventType, occurredAt = DateTime.UtcNow, payload });
                _channel!.BasicPublish("opsrescue.events", eventType, basicProperties: null, body);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "RabbitMQ publish failed for {EventType}; continuing without the broker.", eventType);
            DisposeChannel();
        }

        return Task.CompletedTask;
    }

    private void EnsureChannel(string host)
    {
        if (_connection is { IsOpen: true } && _channel is { IsOpen: true }) return;
        DisposeChannel();
        var factory = new ConnectionFactory
        {
            HostName = host,
            UserName = _configuration["RabbitMQ:UserName"] ?? Environment.GetEnvironmentVariable("RABBITMQ_USERNAME") ?? "guest",
            Password = _configuration["RabbitMQ:Password"] ?? Environment.GetEnvironmentVariable("RABBITMQ_PASSWORD") ?? "guest",
            Port = int.TryParse(_configuration["RabbitMQ:Port"] ?? Environment.GetEnvironmentVariable("RABBITMQ_PORT"), out var port) ? port : 5672,
            DispatchConsumersAsync = true,
            AutomaticRecoveryEnabled = true
        };
        _connection = factory.CreateConnection();
        _channel = _connection.CreateModel();
        _channel.ExchangeDeclare("opsrescue.events", ExchangeType.Topic, durable: true, autoDelete: false);
    }

    private void WarnOnce(string message)
    {
        if (_warned) return;
        _warned = true;
        _logger.LogWarning(message);
    }

    private void DisposeChannel()
    {
        try { _channel?.Dispose(); } catch { }
        try { _connection?.Dispose(); } catch { }
        _channel = null;
        _connection = null;
    }

    public void Dispose() => DisposeChannel();
}
