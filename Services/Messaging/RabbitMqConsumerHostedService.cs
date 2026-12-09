using RabbitMQ.Client;
using RabbitMQ.Client.Events;

namespace OpsRescue.Services.Messaging;

public sealed class RabbitMqConsumerHostedService : BackgroundService
{
    private readonly IConfiguration _configuration;
    private readonly ILogger<RabbitMqConsumerHostedService> _logger;

    public RabbitMqConsumerHostedService(IConfiguration configuration, ILogger<RabbitMqConsumerHostedService> logger)
    {
        _configuration = configuration;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var host = _configuration["RabbitMQ:HostName"] ?? Environment.GetEnvironmentVariable("RABBITMQ_HOST");
        if (string.IsNullOrWhiteSpace(host))
        {
            _logger.LogInformation("RabbitMQ consumer disabled because no broker host is configured.");
            return;
        }

        try
        {
            var factory = new ConnectionFactory
            {
                HostName = host,
                UserName = _configuration["RabbitMQ:UserName"] ?? Environment.GetEnvironmentVariable("RABBITMQ_USERNAME") ?? "guest",
                Password = _configuration["RabbitMQ:Password"] ?? Environment.GetEnvironmentVariable("RABBITMQ_PASSWORD") ?? "guest",
                Port = int.TryParse(_configuration["RabbitMQ:Port"] ?? Environment.GetEnvironmentVariable("RABBITMQ_PORT"), out var port) ? port : 5672,
                DispatchConsumersAsync = true,
                AutomaticRecoveryEnabled = true
            };
            using var connection = factory.CreateConnection();
            using var channel = connection.CreateModel();
            channel.ExchangeDeclare("opsrescue.events", ExchangeType.Topic, durable: true, autoDelete: false);
            var queue = channel.QueueDeclare("opsrescue.local", durable: false, exclusive: true, autoDelete: true).QueueName;
            channel.QueueBind(queue, "opsrescue.events", "#");
            var consumer = new AsyncEventingBasicConsumer(channel);
            consumer.Received += async (_, args) =>
            {
                _logger.LogDebug("RabbitMQ event received: {RoutingKey}", args.RoutingKey);
                await Task.CompletedTask;
            };
            channel.BasicConsume(queue, autoAck: true, consumer);
            await Task.Delay(Timeout.InfiniteTimeSpan, stoppingToken);
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "RabbitMQ consumer unavailable; continuing with HTTP and SignalR workflows.");
        }
    }
}
