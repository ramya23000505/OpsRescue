namespace OpsRescue.Services;

public sealed class AccountApprovalException : Exception
{
    public AccountApprovalException(string message) : base(message) { }
}
