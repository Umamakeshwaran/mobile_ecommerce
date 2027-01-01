// Start file for Plesk on Windows. IIS gives the site a named pipe in PORT instead of a number.
// Next.js puts the port in page addresses, so it gets an ordinary number and only the listener uses the pipe.
const http = require("node:http");
const pipe = process.env.PORT;

if (pipe?.startsWith("\\\\")) {
  process.env.PORT = "3000";
  const { listen } = http.Server.prototype;
  http.Server.prototype.listen = function () {
    http.Server.prototype.listen = listen;
    this.address = () => ({ address: "127.0.0.1", family: "IPv4", port: 3000 });
    return listen.call(this, pipe);
  };
}

require("./server.js");
