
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
                var baseUrl = Environment.GetEnvironmentVariable("SIGNBRIDGE_BASE_URL")
                              ?? "https://transport-louisville-gradually-mods.trycloudflare.com/docs?utm_source=chatgpt.com";
                var apiKey = Environment.GetEnvironmentVariable("SIGNBRIDGE_API_KEY")
                             ?? "ac360b08d80f4b9caa3d26bb8d52303c";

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
    }
}
