"""Return codes of `order_send`, sorted by what they prove."""

DONE = {10008, 10009, 10010}  # placed, done, done_partial
RETRY = {10004, 10020, 10021}  # requote, price changed, no quotes: certainly not executed
# Only codes that prove the server refused. Anything else (10011, 10012, 10031, no reply) is
# UNKNOWN, because the order may have arrived.
REJECTED = {
    10006,
    10007,
    10013,
    10014,
    10015,
    10016,
    10017,
    10018,
    10019,
    10022,
    10024,
    10026,
    10027,
    10030,
    10033,
    10034,
    10040,
    10042,
    10043,
    10044,
    10045,
}
