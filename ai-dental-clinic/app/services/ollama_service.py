"""Backward-compatible imports for older integrations.

New code should import from app.services.openai_service.
"""

from app.services.openai_service import (  # noqa: F401
    extract_name,
    generate_ai_response,
    generate_initial_response,
)
