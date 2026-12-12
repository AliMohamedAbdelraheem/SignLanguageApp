namespace SignLanguageApp.Models;

public class SignRecognitionResponse
{
    public bool Success { get; set; }
    public List<Prediction> Predictions { get; set; } = [];
}

public class Prediction
{
    public string Label { get; set; } = string.Empty;
    public double Confidence { get; set; }
    public BoundingBox BoundingBox { get; set; } = new();
}

public class BoundingBox
{
    public int X { get; set; }
    public int Y { get; set; }
    public int Width { get; set; }
    public int Height { get; set; }
}