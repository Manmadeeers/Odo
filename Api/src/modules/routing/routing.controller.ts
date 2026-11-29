import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { FastifyReply } from 'fastify';
import { AccessTokenGuard } from '../auth/access-token.guard.js';
import {
  createRouteSchema,
  type CreateRouteDto,
} from './dto/create-route.dto.js';
import {
  exportRouteSchema,
  type ExportRouteDto,
} from './dto/export-route.dto.js';
import { RoutingService } from './routing.service.js';
import type { RoutePreview } from './routing.types.js';

@Controller('routes')
@UseGuards(AccessTokenGuard)
export class RoutingController {
  constructor(private readonly routingService: RoutingService) {}

  @Post('preview')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  preview(
    @Body({ schema: createRouteSchema }) input: CreateRouteDto,
  ): Promise<RoutePreview> {
    return this.routingService.createPreview(input);
  }

  @Post('export/gpx')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async exportGpx(
    @Body({ schema: exportRouteSchema }) input: ExportRouteDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<string> {
    const exportedRoute = await this.routingService.createGpxExport(input);

    reply
      .header('Content-Type', exportedRoute.contentType)
      .header(
        'Content-Disposition',
        `attachment; filename="${exportedRoute.filename}"`,
      )
      .header('Cache-Control', 'private, no-store')
      .header('X-Content-Type-Options', 'nosniff');

    return exportedRoute.content;
  }
}
