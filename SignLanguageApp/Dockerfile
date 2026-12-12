FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS base
WORKDIR /app
EXPOSE 8080

FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY ["SignLanguageApp/SignLanguageApp.csproj", "SignLanguageApp/"]
RUN dotnet restore "SignLanguageApp/SignLanguageApp.csproj"
COPY . .
WORKDIR "/src/SignLanguageApp"
RUN dotnet build "SignLanguageApp.csproj" -c Release -o /app/build

FROM build AS publish
RUN dotnet publish "SignLanguageApp.csproj" -c Release -o /app/publish /p:UseAppHost=false

FROM base AS final
WORKDIR /app
COPY --from=publish /app/publish .
ENTRYPOINT ["dotnet", "SignLanguageApp.dll"]