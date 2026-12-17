
using System.Net.Http.Headers;

namespace SignLanguageApp
{
    internal class Program
    {
        static void Main(string[] args)
        {
            // إضافة خدمات MVC
            var builder = WebApplication.CreateBuilder(args);

            builder.Services.AddControllersWithViews();

            // إعداد HttpClient للاتصال بـ SignBridge API
            builder.Services.AddHttpClient("SignBridgeClient", client =>
            {
                var baseUrl = RequiredSetting("SIGNBRIDGE_BASE_URL");
                var apiKey = RequiredSetting("SIGNBRIDGE_API_KEY");

                client.BaseAddress = new Uri(baseUrl);
                client.DefaultRequestHeaders.Add("X-API-Key", apiKey);
            });

            var app = builder.Build();

            if (!app.Environment.IsDevelopment())
            {
                app.UseExceptionHandler("/Home/Error");
                app.UseHsts();
            }

            app.UseHttpsRedirection();
            app.UseStaticFiles();
            app.UseRouting();
            app.UseAuthorization();

            app.MapControllerRoute(
                name: "default",
                pattern: "{controller=SignLanguage}/{action=Index}/{id?}");

            app.Run();
        }

        private static string RequiredSetting(string name)
        {
            var value = Environment.GetEnvironmentVariable(name);
            return !string.IsNullOrWhiteSpace(value)
                ? value
                : throw new InvalidOperationException($"Set the {name} environment variable before using recognition.");
        }
    }
}
