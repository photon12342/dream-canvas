import { Module } from "@nestjs/common";
import { ProvidersModule } from "../providers/providers.module";
import { GenerationsController } from "./generations.controller";
import { GenerationsService } from "./generations.service";

@Module({
  imports: [ProvidersModule],
  controllers: [GenerationsController],
  providers: [GenerationsService],
})
export class GenerationsModule {}
