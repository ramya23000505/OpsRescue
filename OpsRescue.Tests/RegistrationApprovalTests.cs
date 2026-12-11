using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.AspNetCore.Identity;
using OpsRescue.Data;
using OpsRescue.DTOs;
using OpsRescue.Interface;
using OpsRescue.Models;
using OpsRescue.Services;

namespace OpsRescue.Tests;

public sealed class RegistrationApprovalTests
{
    [Theory]
    [InlineData("Pending", "Your account is pending Admin approval.")]
    [InlineData("Rejected", "Your registration request has been rejected by an Administrator.")]
    public async Task Login_rejects_non_approved_accounts_with_the_exact_message(string status, string expectedMessage)
    {
        var user = UserWithPassword(status);
        var service = CreateService(user);

        var exception = await Assert.ThrowsAsync<AccountApprovalException>(() => service.LoginAsync(new LoginDto
        {
            EmailOrUsername = user.Email,
            Password = "CorrectPassword123!"
        }));

        Assert.Equal(expectedMessage, exception.Message);
    }

    [Fact]
    public async Task Login_issues_a_token_only_for_approved_accounts()
    {
        var user = UserWithPassword("Approved");
        var service = CreateService(user);

        var response = await service.LoginAsync(new LoginDto
        {
            EmailOrUsername = user.Email,
            Password = "CorrectPassword123!"
        });

        Assert.Equal("Approved", response.ApprovalStatus);
        Assert.Equal("test-token", response.Token);
    }

    [Fact]
    public async Task Admin_decision_updates_status_and_reviewer_audit_fields()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new AppDbContext(options);
        var user = new User { Id = 7, FirstName = "Pending", LastName = "Applicant", Username = "pending", Email = "pending@example.com", Role = "Operations User", ApprovalStatus = "Pending" };
        db.Users.Add(user);
        await db.SaveChangesAsync();

        var controller = new Controllers.AdminController(db)
        {
            ControllerContext = new Microsoft.AspNetCore.Mvc.ControllerContext
            {
                HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim(ClaimTypes.NameIdentifier, "42"), new Claim(ClaimTypes.Role, "Admin") }, "test")) }
            }
        };

        var result = await controller.DecideRegistrationRequest(7, new RegistrationDecisionDto { Decision = "Approved" });

        Assert.Equal("Approved", user.ApprovalStatus);
        Assert.Equal(42, user.ReviewedBy);
        Assert.NotNull(user.ReviewedAt);
        Assert.IsType<Microsoft.AspNetCore.Mvc.OkObjectResult>(result.Result);
    }

    private static AuthService CreateService(User user)
    {
        var repository = new StubUserRepository(user);
        var options = new DbContextOptionsBuilder<AppDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        var context = new AppDbContext(options);
        return new AuthService(repository, context, new PasswordHasher<User>(), new StubJwtService(), NullLogger<AuthService>.Instance);
    }

    private static User UserWithPassword(string approvalStatus)
    {
        var user = new User
        {
            Id = 1,
            FirstName = "Test",
            LastName = "Applicant",
            Username = "test-applicant",
            Email = "test@example.com",
            Role = "Operations User",
            ApprovalStatus = approvalStatus
        };
        user.Password = new PasswordHasher<User>().HashPassword(user, "CorrectPassword123!");
        return user;
    }

    private sealed class StubJwtService : IJwtService
    {
        public string GenerateToken(int userId, string username, string email, string role) => "test-token";
    }

    private sealed class StubUserRepository(User user) : IUserinterface
    {
        public Task<bool> usernameexistsAsync(string username) => Task.FromResult(false);
        public Task<bool> emailexitsAsync(string email) => Task.FromResult(false);
        public Task<User?> GetbyEmailAsync(string email) => Task.FromResult<User?>(user);
        public Task AddAsync(User value) => Task.CompletedTask;
        public Task<User?> GetByEmailOrUsernameWithProfileAsync(string emailOrUsername) => Task.FromResult<User?>(user);
        public Task<User?> GetByIdWithProfileAsync(int userId) => Task.FromResult<User?>(user);
        public Task<bool> EmployeeIdExistsAsync(string employeeId, string role) => Task.FromResult(false);
        public Task<bool> PartnerIdExistsAsync(string partnerId) => Task.FromResult(false);
    }
}
