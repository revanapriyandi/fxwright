"""MetaTrader 5. Importing this only registers its name; the MT5 package loads on connect."""

from fxwright.brokers.mt5.adapter import MT5Broker

__all__ = ["MT5Broker"]
