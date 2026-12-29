using System.Runtime.InteropServices;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace AudioHelper;

internal sealed class CommandDispatcher(AudioEndpoints endpoints)
{
    public JsonObject Handle(string line)
    {
        if (Parse(line) is not JsonObject request)
        {
            Log.Warn("ignored a line that is not a JSON object");

            return Failure(null, "badRequest");
        }

        var id = request["id"]?.DeepClone();
        var command = Text(request, "cmd");

        try
        {
            return Run(command, request, id);
        }
        catch (COMException error)
        {
            Log.Warn($"{command} failed: {error.Message}");

            return Failure(id, "audioError");
        }
    }

    private JsonObject Run(string? command, JsonObject request, JsonNode? id)
    {
        return command switch
        {
            "list" => List(id),
            "get" => Get(id),
            "setDefault" => SetDefault(id, Text(request, "deviceId")),
            "adjustVolume" => AdjustVolume(id, Number(request, "delta")),
            "toggleMute" => ToggleMute(id),
            _ => Failure(id, "unknownCommand"),
        };
    }

    private JsonObject List(JsonNode? id)
    {
        var devices = new JsonArray();

        foreach (var device in endpoints.ListPlayback())
        {
            devices.Add(new JsonObject { ["id"] = device.Id, ["name"] = device.Name });
        }

        return Success(id, "devices", devices);
    }

    private JsonObject Get(JsonNode? id)
    {
        return Success(id, "device", Json.Device(endpoints.GetDefault()));
    }

    private JsonObject SetDefault(JsonNode? id, string? deviceId)
    {
        if (string.IsNullOrEmpty(deviceId))
        {
            return Failure(id, "missingDeviceId");
        }

        return endpoints.SetDefault(deviceId) ? Success(id, "device", Json.Device(endpoints.GetDefault())) : Failure(id, "notFound");
    }

    private JsonObject AdjustVolume(JsonNode? id, int? delta)
    {
        if (delta is not (>= -100 and <= 100))
        {
            return Failure(id, "badDelta");
        }

        return endpoints.AdjustVolume(delta.Value) ? Get(id) : Failure(id, "noDevice");
    }

    private JsonObject ToggleMute(JsonNode? id)
    {
        var muted = endpoints.ToggleMute();

        return muted is null ? Failure(id, "noDevice") : Success(id, "muted", muted.Value);
    }

    private static JsonObject Success(JsonNode? id, string field, JsonNode? value)
    {
        return new JsonObject
        {
            ["id"] = id,
            ["ok"] = true,
            [field] = value,
        };
    }

    private static JsonObject Failure(JsonNode? id, string error)
    {
        return new JsonObject
        {
            ["id"] = id,
            ["ok"] = false,
            ["error"] = error,
        };
    }

    private static string? Text(JsonObject request, string field)
    {
        return request[field] is JsonValue value && value.TryGetValue<string>(out var text) ? text : null;
    }

    private static int? Number(JsonObject request, string field)
    {
        return request[field] is JsonValue value && value.TryGetValue<int>(out var number) ? number : null;
    }

    private static JsonNode? Parse(string line)
    {
        try
        {
            return JsonNode.Parse(line);
        }
        catch(JsonException)
        {
            return null;
        }
    }
}
