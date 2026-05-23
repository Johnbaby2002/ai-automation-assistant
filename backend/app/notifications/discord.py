from __future__ import annotations


class DiscordNotifier:
    async def send(self, webhook_url: str, text: str) -> None:
        raise NotImplementedError("Discord webhook support is planned for a later adapter.")
