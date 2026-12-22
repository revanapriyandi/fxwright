"""Broker adapters. Importing mt5 only registers its name; the MT5 package loads on connect."""

from fxwright.brokers import mt5 as _mt5
from fxwright.brokers import practice as _practice
from fxwright.brokers.base import Broker, create_broker, register_broker

__all__ = ["Broker", "create_broker", "register_broker"]
del _mt5, _practice
