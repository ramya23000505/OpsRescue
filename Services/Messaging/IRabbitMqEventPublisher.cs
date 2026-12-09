namespace OpsRescue.Services.Messaging;

public interface IRabbitMqEventPublisher
{
    Task PublishAsync(string eventType, object payload, CancellationToken cancellationToken = default);
}
