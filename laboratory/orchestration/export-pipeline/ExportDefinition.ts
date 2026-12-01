export interface ExportDefinition {

    directory: string;

    filename: string;

    data: unknown;

    audience?: "PRIVATE" | "PUBLIC_SCIENTIFIC";

}