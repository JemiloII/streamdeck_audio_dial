using System.Runtime.InteropServices;
using System.Text.Json.Nodes;

namespace AudioHelper;

[ComVisible(true)]
internal sealed class ChangeWatcher(AudioEndpoints endpoints, LineWriter output)
    : IMMNotificationClient, IAudioEndpointVolumeCallback, IDisposable
{
    private static readonly TimeSpan PollInterval = TimeSpan.FromSeconds(1);

    private readonly AutoResetEvent changed = new(false);
    private readonly CancellationTokenSource stopping = new();
    private IAudioEndpointVolume? watchedVolume;
    private DefaultDevice? lastSeen;
    private Thread? worker;

    public void Start()
    {
        if (!endpoints.RegisterNotifications(this))
        {
            Log.Warn("device change notifications unavailable, falling back to polling");
        }

        lastSeen = endpoints.GetDefault();
        WatchVolume();
        worker = new Thread(Run) { IsBackground = true, Name = "change-watcher" };
        worker.Start();
    }

    public void Dispose()
    {
        stopping.Cancel();
        changed.Set();
        worker?.Join(PollInterval * 2);
        endpoints.UnregisterNotifications(this);
        watchedVolume?.UnregisterControlChangeNotify(this);
        changed.Dispose();
        stopping.Dispose();
    }

    public int OnDeviceStateChanged(string deviceId, int newState) => Signal();

    public int OnDeviceAdded(string deviceId) => Signal();

    public int OnDeviceRemoved(string deviceId) => Signal();

    public int OnDefaultDeviceChanged(EDataFlow dataFlow, ERole role, string? deviceId) => Signal();

    public int OnPropertyValueChanged(string deviceId, PropertyKey key) => 0;

    public int OnNotify(IntPtr notificationData) => Signal();

    private int Signal()
    {
        changed.Set();

        return 0;
    }

    private void Run()
    {
        while (!stopping.IsCancellationRequested)
        {
            changed.WaitOne(PollInterval);
            CheckSafely();
        }
    }

    private void CheckSafely()
    {
        try
        {
            Check();
        }
        catch (COMException error)
        {
            Log.Warn($"change check failed: {error.Message}");
        }
    }

    private void Check()
    {
        var current = endpoints.GetDefault();
        var previous = lastSeen;
        lastSeen = current;

        if (current?.Id != previous?.Id)
        {
            WatchVolume();
            output.Write(new JsonObject
            {
                ["event"] = "defaultChanged",
                ["device"] = Json.Device(current),
            });

            return;
        }

        if (current is not null && current.Muted != previous?.Muted)
        {
            output.Write(new JsonObject
            {
                ["event"] = "muteChanged",
                ["device"] = Json.Device(current),
            });
        }
    }

    private void WatchVolume()
    {
        watchedVolume?.UnregisterControlChangeNotify(this);
        watchedVolume = endpoints.DefaultVolume();
        watchedVolume?.RegisterControlChangeNotify(this);
    }
}
