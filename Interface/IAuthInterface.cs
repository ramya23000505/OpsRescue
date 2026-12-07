using OpsRescue.DTOs;

namespace OpsRescue.Interface
{
    public interface IAuthInterface
    {
        Task<AuthResponseDto> RegisterAsync(RegisterDto dto);
        Task<int> CreateAdminAsync(RegisterDto dto, int actorUserId);
        Task<int> CreateUserForAdminAsync(RegisterDto dto, int actorUserId);
        Task<int> ProvisionInitialAdminAsync(RegisterDto dto);
        Task<AuthResponseDto> LoginAsync(LoginDto dto);
        Task<AuthResponseDto?> GetUserWithProfileAsync(int userId);
    }
}
