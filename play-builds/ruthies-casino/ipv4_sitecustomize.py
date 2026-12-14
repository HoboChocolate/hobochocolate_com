import socket
_g = socket.getaddrinfo
def getaddrinfo(host, port, family=0, *a, **k):
    return _g(host, port, socket.AF_INET, *a, **k)
socket.getaddrinfo = getaddrinfo
