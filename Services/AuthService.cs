using System.ComponentModel.DataAnnotations;
using System.Data;
using OpsRescue.Data;
using OpsRescue.DTOs;
using OpsRescue.Interface;
using OpsRescue.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.IdentityModel.Tokens;

namespace OpsRescue.Services
{
    public class AuthService : IAuthInterface
    {
        private readonly IUserinterface _userRepository;
        private readonly AppDbContext _context;
        private readonly IPasswordHasher<User> _passwordHasher;
        private readonly IJwtService _jwtService;
        private readonly ILogger<AuthService> _logger;
        private readonly User _dummyUser = new();
        private static readonly Lazy<string> DummyPasswordHash = new(() =>
            new PasswordHasher<User>().HashPassword(new User(), Guid.NewGuid().ToString("N")));

        private static readonly HashSet<string> PublicRegistrationRoles = new(StringComparer.Ordinal)
        {
            "Operations Manager",
            "Operations User",
            "Delivery Partner"
        };

        private static readonly HashSet<string> KnownRoles = new(StringComparer.Ordinal)
        {
            "Admin",
            "Operations Manager",
            "Operations User",
            "Delivery Partner"
        };

        public AuthService(
            IUserinterface userRepository,
            AppDbContext context,
            IPasswordHasher<User> passwordHasher,
            IJwtService jwtService,
            ILogger<AuthService> logger)
        {
            _userRepository = userRepository;
            _context = context;
            _passwordHasher = passwordHasher;
            _jwtService = jwtService;
            _logger = logger;
        }

        public async Task<AuthResponseDto> RegisterAsync(RegisterDto dto)
        {
            if (string.Equals(dto.Role, "Admin", StringComparison.Ordinal))
            {
                _logger.LogWarning("Rejected attempt to create an Admin through public registration.");
                throw new ArgumentException("Admin accounts cannot be created through public registration.");
            }

            if (!PublicRegistrationRoles.Contains(dto.Role))
                throw new ArgumentException("This role cannot be created through public registration. Contact an administrator.");

            var user = await CreateUserAsync(dto, allowAdmin: false, requireFirstAdmin: false, approvalStatus: "Pending");
            return BuildAuthResponse(user, includeToken: false, message: "Registration submitted. An Administrator must approve your account before you can sign in.");
        }

        public async Task<int> CreateAdminAsync(RegisterDto dto, int actorUserId)
        {
            if (!string.Equals(dto.Role, "Admin", StringComparison.Ordinal))
                throw new ArgumentException("Role must be Admin when creating an administrator account.");

            ValidateAdminPassword(dto.Password);
            var user = await CreateUserAsync(dto, allowAdmin: true, requireFirstAdmin: false, approvalStatus: "Approved");
            _logger.LogWarning(
                "Admin account created through the authorized Admin API. ActorUserId={ActorUserId}, NewUserId={NewUserId}.",
                actorUserId,
                user.Id);
            return user.Id;
        }

        public async Task<int> CreateUserForAdminAsync(RegisterDto dto, int actorUserId)
        {
            if (!KnownRoles.Contains(dto.Role) || string.Equals(dto.Role, "Admin", StringComparison.Ordinal))
                throw new ArgumentException("Choose an operational or Delivery Partner role for this account.");

            var user = await CreateUserAsync(dto, allowAdmin: false, requireFirstAdmin: false, approvalStatus: "Approved");
            _logger.LogInformation(
                "User account provisioned by an Admin. ActorUserId={ActorUserId}, NewUserId={NewUserId}, Role={Role}.",
                actorUserId,
                user.Id,
                user.Role);
            return user.Id;
        }

        public async Task<int> ProvisionInitialAdminAsync(RegisterDto dto)
        {
            if (!string.Equals(dto.Role, "Admin", StringComparison.Ordinal))
                throw new ArgumentException("Role must be Admin for initial provisioning.");

            ValidateAdminPassword(dto.Password);
            var user = await CreateUserAsync(dto, allowAdmin: true, requireFirstAdmin: true, approvalStatus: "Approved");
            _logger.LogWarning(
                "Initial Admin account provisioned by the local one-time bootstrap command. UserId={UserId}.",
                user.Id);
            return user.Id;
        }

        public async Task<AuthResponseDto> LoginAsync(LoginDto dto)
        {
            var user = await _userRepository.GetByEmailOrUsernameWithProfileAsync(dto.EmailOrUsername);
            if (user == null)
            {
                _passwordHasher.VerifyHashedPassword(_dummyUser, DummyPasswordHash.Value, dto.Password);
                _logger.LogWarning("Authentication failed: invalid credentials.");
                throw new UnauthorizedAccessException("Invalid credentials.");
            }

            var verifyResult = _passwordHasher.VerifyHashedPassword(user, user.Password, dto.Password);
            if (verifyResult == PasswordVerificationResult.Failed || !KnownRoles.Contains(user.Role))
            {
                _logger.LogWarning("Authentication failed: invalid credentials.");
                throw new UnauthorizedAccessException("Invalid credentials.");
            }

            if (string.Equals(user.ApprovalStatus, "Pending", StringComparison.OrdinalIgnoreCase))
                throw new AccountApprovalException("Your account is pending Admin approval.");
            if (string.Equals(user.ApprovalStatus, "Rejected", StringComparison.OrdinalIgnoreCase))
                throw new AccountApprovalException("Your registration request has been rejected by an Administrator.");

            return BuildAuthResponse(user);
        }

        public async Task<AuthResponseDto?> GetUserWithProfileAsync(int userId)
        {
            var user = await _userRepository.GetByIdWithProfileAsync(userId);
            return user == null ? null : BuildAuthResponse(user, includeToken: false);
        }

        private async Task<User> CreateUserAsync(RegisterDto dto, bool allowAdmin, bool requireFirstAdmin, string approvalStatus)
        {
            ValidateDto(dto);

            if (!KnownRoles.Contains(dto.Role) || (dto.Role == "Admin" && !allowAdmin))
                throw new ArgumentException("Invalid role specified.");

            if (dto.Role == "Admin")
                ValidateAdminPassword(dto.Password);

            await ValidateRoleSpecificFieldsAsync(dto);

            var isolationLevel = requireFirstAdmin ? IsolationLevel.Serializable : IsolationLevel.ReadCommitted;
            var strategy = _context.Database.CreateExecutionStrategy();

            return await strategy.ExecuteAsync(async () =>
            {
                await using var transaction = await _context.Database.BeginTransactionAsync(isolationLevel);
                try
                {
                    if (requireFirstAdmin && await _context.Users.AnyAsync(user => user.Role == "Admin"))
                    {
                        throw new InvalidOperationException(
                            "An Admin account already exists. Initial Admin provisioning is one-time only.");
                    }

                    if (await _userRepository.usernameexistsAsync(dto.Username))
                        throw new InvalidOperationException("Username already exists.");

                    if (await _userRepository.emailexitsAsync(dto.Email))
                        throw new InvalidOperationException("Email already exists.");

                    var user = new User
                    {
                        FirstName = dto.FirstName,
                        LastName = dto.LastName,
                        Username = dto.Username,
                        Email = dto.Email,
                        PhoneNumber = dto.PhoneNumber,
                        Role = dto.Role,
                        ApprovalStatus = approvalStatus,
                        CreatedAt = DateTime.UtcNow
                    };

                    user.Password = _passwordHasher.HashPassword(user, dto.Password);

                    switch (dto.Role)
                    {
                        case "Operations Manager":
                            user.OperationsManagerProfile = new OperationsManagerProfile
                            {
                                EmployeeId = dto.EmployeeId!,
                                Department = dto.Department!,
                                BranchLocation = dto.BranchLocation!,
                                Designation = dto.Designation!
                            };
                            break;

                        case "Operations User":
                            user.OperationsUserProfile = new OperationsUserProfile
                            {
                                EmployeeId = dto.EmployeeId!,
                                Department = dto.Department!,
                                BranchLocation = dto.BranchLocation!,
                                Designation = dto.Designation!
                            };
                            break;

                        case "Delivery Partner":
                            user.DeliveryPartnerProfile = new DeliveryPartnerProfile
                            {
                                PartnerId = dto.PartnerId!,
                                CompanyName = dto.CompanyName!,
                                VehicleNumber = dto.VehicleNumber!,
                                OperatingLocation = dto.OperatingLocation!
                            };
                            break;
                    }

                    await _userRepository.AddAsync(user);
                    await transaction.CommitAsync();
                    return user;
                }
                catch
                {
                    await transaction.RollbackAsync();
                    throw;
                }
            });
        }

        private static void ValidateDto(RegisterDto dto)
        {
            var validationResults = new List<ValidationResult>();
            var isValid = Validator.TryValidateObject(
                dto,
                new ValidationContext(dto),
                validationResults,
                validateAllProperties: true);

            if (!isValid)
            {
                var message = string.Join(" ", validationResults
                    .Select(result => result.ErrorMessage)
                    .Where(error => !string.IsNullOrWhiteSpace(error)));
                throw new ArgumentException(string.IsNullOrWhiteSpace(message)
                    ? "Registration details are invalid."
                    : message);
            }
        }

        private static void ValidateAdminPassword(string password)
        {
            if (string.IsNullOrWhiteSpace(password) || password.Length < 15)
            {
                throw new ArgumentException("Admin passwords must be at least 15 characters long.");
            }
        }

        private async Task ValidateRoleSpecificFieldsAsync(RegisterDto dto)
        {
            if (dto.Role is "Operations Manager" or "Operations User")
            {
                if (string.IsNullOrWhiteSpace(dto.EmployeeId) ||
                    string.IsNullOrWhiteSpace(dto.Department) ||
                    string.IsNullOrWhiteSpace(dto.BranchLocation) ||
                    string.IsNullOrWhiteSpace(dto.Designation))
                {
                    throw new ArgumentException($"EmployeeId, Department, BranchLocation, and Designation are required for {dto.Role}.");
                }

                if (await _userRepository.EmployeeIdExistsAsync(dto.EmployeeId, dto.Role))
                    throw new InvalidOperationException($"Employee ID '{dto.EmployeeId}' is already registered.");
            }
            else if (dto.Role == "Delivery Partner")
            {
                if (string.IsNullOrWhiteSpace(dto.PartnerId) ||
                    string.IsNullOrWhiteSpace(dto.CompanyName) ||
                    string.IsNullOrWhiteSpace(dto.VehicleNumber) ||
                    string.IsNullOrWhiteSpace(dto.OperatingLocation))
                {
                    throw new ArgumentException("PartnerId, CompanyName, VehicleNumber, and OperatingLocation are required for Delivery Partner.");
                }

                if (await _userRepository.PartnerIdExistsAsync(dto.PartnerId))
                    throw new InvalidOperationException($"Partner ID '{dto.PartnerId}' is already registered.");
            }
        }

        private AuthResponseDto BuildAuthResponse(User user, bool includeToken = true, string? message = null)
        {
            object? roleProfile = user.Role switch
            {
                "Operations Manager" => user.OperationsManagerProfile is null ? null : new
                {
                    user.OperationsManagerProfile.EmployeeId,
                    user.OperationsManagerProfile.Department,
                    user.OperationsManagerProfile.BranchLocation,
                    user.OperationsManagerProfile.Designation
                },
                "Operations User" => user.OperationsUserProfile is null ? null : new
                {
                    user.OperationsUserProfile.EmployeeId,
                    user.OperationsUserProfile.Department,
                    user.OperationsUserProfile.BranchLocation,
                    user.OperationsUserProfile.Designation
                },
                "Delivery Partner" => user.DeliveryPartnerProfile is null ? null : new
                {
                    user.DeliveryPartnerProfile.PartnerId,
                    user.DeliveryPartnerProfile.CompanyName,
                    user.DeliveryPartnerProfile.VehicleNumber,
                    user.DeliveryPartnerProfile.OperatingLocation
                },
                "Admin" => null,
                _ => null
            };

            return new AuthResponseDto
            {
                UserId = user.Id,
                FullName = $"{user.FirstName} {user.LastName}".Trim(),
                Username = user.Username,
                Email = user.Email,
                Role = user.Role,
                Token = includeToken ? _jwtService.GenerateToken(user.Id, user.Username, user.Email, user.Role) : string.Empty,
                ApprovalStatus = user.ApprovalStatus,
                Message = message,
                RoleProfile = roleProfile
            };
        }
    }
}
