using Microsoft.AspNetCore.Mvc;
using SignLanguageApp.Models;
using System.Net.Http.Headers;

namespace SignLanguageApp.Controllers;

public class SignLanguageController(IHttpClientFactory httpClientFactory, ILogger<SignLanguageController> logger) : Controller
{
    private readonly IHttpClientFactory _httpClientFactory = httpClientFactory;
    private readonly ILogger<SignLanguageController> _logger = logger;

    public IActionResult Index()
    {
        return View();
    }

    [HttpPost("recognize")]
    public async Task<IActionResult> Recognize(IFormFile? file, CancellationToken cancellationToken)
    {
        if (file == null || file.Length == 0)
        {
            return BadRequest(new { success = false, message = "لم يتم رفع أي صورة." });
        }

        using var form = new MultipartFormDataContent();
        using var stream = file.OpenReadStream();

        var fileContent = new StreamContent(stream);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue(file.ContentType);
        form.Add(fileContent, "file", file.FileName);

        try
        {
            using var client = _httpClientFactory.CreateClient("SignBridgeClient");
            using var response = await client.PostAsync("/api/v1/sign-language/recognize", form, cancellationToken);

            if (!response.IsSuccessStatusCode)
            {
                return StatusCode((int)response.StatusCode, new
                {
                    success = false,
                    message = $"فشل الاتصال بالـ API. رمز الحالة: {response.StatusCode}"
                });
            }

            var result = await response.Content.ReadFromJsonAsync<SignRecognitionResponse>(cancellationToken);
            return Json(result);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            return new EmptyResult();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "SignBridge recognition request failed.");
            return StatusCode(500, new { success = false, message = "Recognition is unavailable." });
        }
    }
}