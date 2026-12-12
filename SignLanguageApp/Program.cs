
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
                client.BaseAddress = new Uri("https://coordinator-sealed-ashley-academy.trycloudflare.com/docs?utm_source=chatgpt.com");
                client.DefaultRequestHeaders.Add("X-API-Key", "2a861bbb89e54d05ae837900542be88c");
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
