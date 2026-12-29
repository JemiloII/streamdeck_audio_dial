using AudioHelper;

var output = new LineWriter();
var endpoints = new AudioEndpoints();
var dispatcher = new CommandDispatcher(endpoints);

using var watcher = new ChangeWatcher(endpoints, output);
watcher.Start();

while (Console.In.ReadLine() is { } line)
{
    if (!string.IsNullOrWhiteSpace(line))
    {
        output.Write(dispatcher.Handle(line));
    }
}
