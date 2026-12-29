using System.Runtime.InteropServices;

namespace AudioHelper;

internal sealed record PlaybackDevice(string Id, string Name);

internal sealed record DefaultDevice(string Id, string Name, bool Muted, int Volume);

internal sealed class AudioEndpoints
{
    private const int DeviceStateActive = 1;
    private const int ClassContextAll = 23;
    private const int StorageRead = 0;
    private const int MaxDevices = 64;
    private const ushort VarTypeWideString = 31;
    private const string UnknownName = "Unknown device";

    private static readonly ERole[] AllRoles = [ERole.Console, ERole.Multimedia, ERole.Communications];
    private static readonly Guid EndpointVolumeId = typeof(IAudioEndpointVolume).GUID;
    private static PropertyKey friendlyNameKey = new()
    {
        FormatId = new Guid("A45C254E-DF1C-4EFD-8020-67D146A850E0"),
        PropertyId = 14,
    };

    private readonly object gate = new();
    private readonly IMMDeviceEnumerator enumerator = (IMMDeviceEnumerator)new MMDeviceEnumeratorComObject();

    public List<PlaybackDevice> ListPlayback()
    {
        lock (gate)
        {
            return ActiveRenderDevices()
                .Select(entry => new PlaybackDevice(entry.Id, FriendlyName(entry.Device)))
                .ToList();
        }
    }

    public DefaultDevice? GetDefault()
    {
        lock (gate)
        {
            var device = DefaultEndpoint();

            if (device is null || device.GetId(out var id) != 0)
            {
                return null;
            }

            var muted = false;
            var level = 0f;
            var volume = Volume(device);
            volume?.GetMute(out muted);
            volume?.GetMasterVolumeLevelScalar(out level);

            return new DefaultDevice(id, FriendlyName(device), muted, ToPercent(level));
        }
    }

    public bool AdjustVolume(int delta)
    {
        lock (gate)
        {
            var device = DefaultEndpoint();
            var volume = device is null ? null : Volume(device);

            if (volume is null || volume.GetMasterVolumeLevelScalar(out var level) != 0)
            {
                return false;
            }

            var context = Guid.Empty;
            var percent = Math.Clamp(ToPercent(level) + delta, 0, 100);

            if (delta > 0)
            {
                volume.SetMute(false, ref context);
            }

            return volume.SetMasterVolumeLevelScalar(percent / 100f, ref context) == 0;
        }
    }

    public bool SetDefault(string deviceId)
    {
        lock (gate)
        {
            if (!ActiveRenderDevices().Any(entry => entry.Id == deviceId))
            {
                return false;
            }

            var policy = (IPolicyConfig)new PolicyConfigComObject();
            var allSet = true;

            foreach (var role in AllRoles)
            {
                allSet &= policy.SetDefaultEndpoint(deviceId, role) == 0;
            }

            return allSet;
        }
    }

    public bool? ToggleMute()
    {
        lock (gate)
        {
            var device = DefaultEndpoint();
            var volume = device is null ? null : Volume(device);

            if (volume is null || volume.GetMute(out var muted) != 0)
            {
                return null;
            }

            var context = Guid.Empty;
            var next = !muted;

            return volume.SetMute(next, ref context) == 0 ? next : null;
        }
    }

    public IAudioEndpointVolume? DefaultVolume()
    {
        lock (gate)
        {
            var device = DefaultEndpoint();

            return device is null ? null : Volume(device);
        }
    }

    public bool RegisterNotifications(IMMNotificationClient client)
    {
        lock (gate)
        {
            return enumerator.RegisterEndpointNotificationCallback(client) == 0;
        }
    }

    public void UnregisterNotifications(IMMNotificationClient client)
    {
        lock (gate)
        {
            enumerator.UnregisterEndpointNotificationCallback(client);
        }
    }

    private IMMDevice? DefaultEndpoint()
    {
        var found = enumerator.GetDefaultAudioEndpoint(EDataFlow.Render, ERole.Console, out var device) == 0;

        return found ? device : null;
    }

    private List<(string Id, IMMDevice Device)> ActiveRenderDevices()
    {
        var devices = new List<(string Id, IMMDevice Device)>();

        if (enumerator.EnumAudioEndpoints(EDataFlow.Render, DeviceStateActive, out var collection) != 0)
        {
            return devices;
        }

        collection.GetCount(out var count);
        var bounded = Math.Min(count, MaxDevices);

        for (var index = 0; index < bounded; index++)
        {
            if (collection.Item(index, out var device) == 0 && device.GetId(out var id) == 0)
            {
                devices.Add((id, device));
            }
        }

        return devices;
    }

    private static int ToPercent(float level) => (int)Math.Round(level * 100);

    private static IAudioEndpointVolume? Volume(IMMDevice device)
    {
        var iid = EndpointVolumeId;
        var activated = device.Activate(ref iid, ClassContextAll, IntPtr.Zero, out var instance) == 0;

        return activated ? instance as IAudioEndpointVolume : null;
    }

    private static string FriendlyName(IMMDevice device)
    {
        if (device.OpenPropertyStore(StorageRead, out var store) != 0)
        {
            return UnknownName;
        }

        if (store.GetValue(ref friendlyNameKey, out var value) != 0)
        {
            return UnknownName;
        }

        var name = value.VarType == VarTypeWideString ? Marshal.PtrToStringUni(value.Pointer) : null;
        NativeMethods.PropVariantClear(ref value);

        return string.IsNullOrWhiteSpace(name) ? UnknownName : name;
    }
}
