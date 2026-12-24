import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { FastifyReply } from 'fastify';
import { AccessTokenGuard } from '../auth/access-token.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthenticatedRequestUser } from '../auth/auth.types.js';
import {
  createRouteAlternativesSchema,
  createRouteSchema,
  type CreateRouteAlternativesDto,
  type CreateRouteDto,
} from './dto/create-route.dto.js';
import {
  exportRouteSchema,
  type ExportRouteDto,
} from './dto/export-route.dto.js';
import { saveRouteSchema, type SaveRouteDto } from './dto/save-route.dto.js';
import { shareRouteSchema, type ShareRouteDto } from './dto/share-route.dto.js';
import {
  searchDestinationsSchema,
  type SearchDestinationsDto,
} from './dto/search-destinations.dto.js';
import { DestinationSearchService } from './destination-search.service.js';
import { RoutingService } from './routing.service.js';
import type {
  RouteAlternative,
  DestinationMatch,
  RoutePreview,
  SavedRouteSummary,
  SavedRouteDetail,
  SocialRouteSummary,
} from './routing.types.js';

@Controller('routes')
@UseGuards(AccessTokenGuard)
export class RoutingController {
  constructor(
    private readonly routingService: RoutingService,
    private readonly destinationSearch: DestinationSearchService,
  ) {}

  @Post('destinations/search')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  searchDestinations(
    @Body({ schema: searchDestinationsSchema }) input: SearchDestinationsDto,
  ): Promise<DestinationMatch[]> {
    return this.destinationSearch.search(input);
  }

  @Get('saved')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  listSavedRoutes(
    @CurrentUser() user: AuthenticatedRequestUser,
  ): Promise<SavedRouteSummary[]> {
    return this.routingService.listSavedRoutes(user.id);
  }

  @Get('saved/:id')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  getSavedRoute(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Param('id', new ParseUUIDPipe()) routeId: string,
  ): Promise<SavedRouteDetail> {
    return this.routingService.getSavedRoute(user.id, routeId);
  }

  @Post('saved')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  saveRoute(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Body({ schema: saveRouteSchema }) input: SaveRouteDto,
  ): Promise<SavedRouteSummary> {
    return this.routingService.saveRoute(user.id, input);
  }

  @Patch('saved/:id/share')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  setRouteSharing(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Param('id', new ParseUUIDPipe()) routeId: string,
    @Body({ schema: shareRouteSchema }) input: ShareRouteDto,
  ): Promise<SavedRouteSummary> {
    return this.routingService.setRouteSharing(user.id, routeId, input);
  }

  @Get('social')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  listSocialRoutes(
    @CurrentUser() user: AuthenticatedRequestUser,
  ): Promise<SocialRouteSummary[]> {
    return this.routingService.listSocialRoutes(user.id);
  }

  @Post('social/:id/export/gpx')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  async exportSocialRoute(
    @Param('id', new ParseUUIDPipe()) routeId: string,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<string> {
    const exportedRoute =
      await this.routingService.createSocialGpxExport(routeId);
    this.setDownloadHeaders(
      reply,
      exportedRoute.filename,
      exportedRoute.contentType,
    );
    return exportedRoute.content;
  }

  @Delete('saved/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  deleteSavedRoute(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Param('id', new ParseUUIDPipe()) routeId: string,
  ): Promise<void> {
    return this.routingService.deleteSavedRoute(user.id, routeId);
  }

  @Post('saved/:id/export/gpx')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async exportSavedRoute(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Param('id', new ParseUUIDPipe()) routeId: string,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<string> {
    const exportedRoute = await this.routingService.createSavedGpxExport(
      user.id,
      routeId,
    );
    this.setDownloadHeaders(
      reply,
      exportedRoute.filename,
      exportedRoute.contentType,
    );
    return exportedRoute.content;
  }

  @Post('preview')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  preview(
    @Body({ schema: createRouteSchema }) input: CreateRouteDto,
  ): Promise<RoutePreview> {
    return this.routingService.createPreview(input);
  }

  @Post('alternatives')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  alternatives(
    @Body({ schema: createRouteAlternativesSchema })
    input: CreateRouteAlternativesDto,
  ): Promise<RouteAlternative[]> {
    return this.routingService.createAlternatives(input);
  }

  @Post('export/gpx')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async exportGpx(
    @Body({ schema: exportRouteSchema }) input: ExportRouteDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<string> {
    const exportedRoute = await this.routingService.createGpxExport(input);

    this.setDownloadHeaders(
      reply,
      exportedRoute.filename,
      exportedRoute.contentType,
    );

    return exportedRoute.content;
  }

  private setDownloadHeaders(
    reply: FastifyReply,
    filename: string,
    contentType: string,
  ): void {
    reply
      .header('Content-Type', contentType)
      .header('Content-Disposition', `attachment; filename="${filename}"`)
      .header('Cache-Control', 'private, no-store')
      .header('X-Content-Type-Options', 'nosniff');
  }
}
