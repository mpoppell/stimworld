"""Access (access)
For: who may see and change what. Accounts holds each Home Assistant account's level, Viewer works out what one account may see, and doors checks each request.
Remember: Home Assistant's own entities are shared by every account, so they only ever get Viewer.shared()."""
