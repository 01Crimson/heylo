from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response, status

from app import VERSION
from app.schemas.health import Liveness, Readiness
from app.services.health import HealthService

router = APIRouter(prefix="/health", tags=["health"])


def get_health_service(request: Request) -> HealthService:
    service: HealthService = request.app.state.health_service
    return service


@router.get("/live")
async def live() -> Liveness:
    """The process is running. Does not touch the database or Redis."""
    return Liveness(version=VERSION)


@router.get("/ready", responses={503: {"model": Readiness}})
async def ready(
    response: Response, service: Annotated[HealthService, Depends(get_health_service)]
) -> Readiness:
    """The API can do real work: database reachable and migrated, Redis reachable."""
    result = await service.readiness()
    if not result.ready:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    return result
