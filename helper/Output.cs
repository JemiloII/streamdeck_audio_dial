using System.Text.Json.Nodes;

namespace AudioHelper;

internal sealed class LineWriter
{
    private readonly object gate = new();

    public void Write(JsonObject message)
    {
        var line = message.ToJsonString();

        lock (gate)
        {
            Console.Out.WriteLine(line);
            Console.Out.Flush();
        }
    }
}

internal static class Log
{
    public static void Warn(string message)
    {
        Console.Error.WriteLine($"warn: {message}");
    }
}

internal static class Json
{
    public static JsonNode? Device(DefaultDevice? device)
    {
        if (device is null)
        {
            return null;
        }

        return new JsonObject
        {
            ["id"] = device.Id,
            ["name"] = device.Name,
            ["muted"] = device.Muted,
            ["volume"] = device.Volume,
        };
    }
}
