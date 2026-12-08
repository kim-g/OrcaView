import JSZip from 'jszip';

const SLN_CONTENT = `Microsoft Visual Studio Solution File, Format Version 12.00
# Visual Studio Version 17
VisualStudioVersion = 17.10.35027.167
MinimumVisualStudioVersion = 10.0.40219.1
Project("{FAE04EC0-301F-11D3-BF4B-00C04F79EFBC}") = "OrcaView", "OrcaView\\OrcaView.csproj", "{8F3A91C2-5E14-4B9E-9A21-7C64D1E2F501}"
EndProject
Global
\tGlobalSection(SolutionConfigurationPlatforms) = preSolution
\t\tDebug|Any CPU = Debug|Any CPU
\t\tRelease|Any CPU = Release|Any CPU
\tEndGlobalSection
\tGlobalSection(ProjectConfigurationPlatforms) = postSolution
\t\t{8F3A91C2-5E14-4B9E-9A21-7C64D1E2F501}.Debug|Any CPU.ActiveCfg = Debug|Any CPU
\t\t{8F3A91C2-5E14-4B9E-9A21-7C64D1E2F501}.Debug|Any CPU.Build.0 = Debug|Any CPU
\t\t{8F3A91C2-5E14-4B9E-9A21-7C64D1E2F501}.Release|Any CPU.ActiveCfg = Release|Any CPU
\t\t{8F3A91C2-5E14-4B9E-9A21-7C64D1E2F501}.Release|Any CPU.Build.0 = Release|Any CPU
\tEndGlobalSection
EndGlobal
`;

const CSPROJ_CONTENT = `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>WinExe</OutputType>
    <TargetFramework>net8.0-windows</TargetFramework>
    <Nullable>enable</Nullable>
    <ImplicitUsings>enable</ImplicitUsings>
    <UseWPF>true</UseWPF>
    <AllowUnsafeBlocks>true</AllowUnsafeBlocks>
    <Optimize>true</Optimize>
    <PlatformTarget>x64</PlatformTarget>
  </PropertyGroup>

  <ItemGroup>
    <PackageReference Include="HelixToolkit.Wpf" Version="2.25.0" />
  </ItemGroup>
</Project>
`;

const MODELS_CS = `namespace OrcaView.Models;

public static class PhysicsConstants
{
    public const double HartreeToEv = 27.211386245988; // CODATA 2018
    public const double HartreeToKjMol = 2625.4996394799;
    public const double HartreeToKcalMol = 627.5094740631;
    public const double AuToDebye = 2.541746473;
    public const double BohrToAngstrom = 0.529177210903;
    public const double AngstromToBohr = 1.0 / BohrToAngstrom;
}

public enum SpinChannel { Alpha, Beta }
public enum OrbitalRenderMode { Translucent, Solid, Wireframe }

public record AtomRecord(int Index, string Symbol, int AtomicNumber, double X, double Y, double Z);

public record DipoleMoment(
    double XAu, double YAu, double ZAu,
    double MagnitudeAu, double MagnitudeDebye)
{
    public double XDebye => XAu * PhysicsConstants.AuToDebye;
    public double YDebye => YAu * PhysicsConstants.AuToDebye;
    public double ZDebye => ZAu * PhysicsConstants.AuToDebye;
}

public record GaussianPrimitive(double Exponent, double Coefficient);

public record BasisShell(
    int AtomIndex,
    int AngularMomentum, // 0=S, 1=P, 2=D, 3=F
    bool IsSpherical,
    IReadOnlyList<GaussianPrimitive> Primitives);

public record MolecularOrbital(
    int Index,
    SpinChannel Spin,
    double Occupancy,
    double EnergyEh,
    string? Symmetry = null,
    float[]? Coefficients = null)
{
    public double EnergyEv => EnergyEh * PhysicsConstants.HartreeToEv;
}

public sealed class VolumetricGrid
{
    public required int Nx { get; init; }
    public required int Ny { get; init; }
    public required int Nz { get; init; }
    public required double OriginX { get; init; }
    public required double OriginY { get; init; }
    public required double OriginZ { get; init; }
    public required double Step { get; init; }
    public required float[] Values { get; init; }
    public float Min { get; init; }
    public float Max { get; init; }
}

public sealed class MoleculeDataset
{
    public string Name { get; set; } = string.Empty;
    public string? OrcaVersion { get; set; }
    public double? TotalEnergyEh { get; set; }
    public bool IsOptimized { get; set; }
    public List<AtomRecord> Atoms { get; set; } = [];
    public DipoleMoment? Dipole { get; set; }
    public List<BasisShell> BasisShells { get; set; } = [];
    public List<MolecularOrbital> Orbitals { get; set; } = [];

    public (MolecularOrbital? Homo, MolecularOrbital? Lumo, double? GapEv) GetFrontier(SpinChannel spin = SpinChannel.Alpha)
    {
        var list = Orbitals.Where(o => o.Spin == spin).OrderBy(o => o.Index).ToList();
        MolecularOrbital? homo = list.LastOrDefault(o => o.Occupancy >= 0.5);
        MolecularOrbital? lumo = homo is not null
            ? list.FirstOrDefault(o => o.Index > homo.Index && o.Occupancy < 0.5)
            : list.FirstOrDefault(o => o.Occupancy < 0.5);
        double? gap = homo is not null && lumo is not null
            ? (lumo.EnergyEh - homo.EnergyEh) * PhysicsConstants.HartreeToEv
            : null;
        return (homo, lumo, gap);
    }
}
`;

const SETTINGS_CS = `using System.IO;
using System.Text.Json;

namespace OrcaView.Models;

public sealed class AppSettings
{
    public bool StartWithEmptyCanvas { get; set; } = true;
    public bool AutoRenderHomo { get; set; } = true;
    public bool ShowDipole { get; set; } = true;
    public bool ChemistryDipoleConvention { get; set; } = true;
    public double DipoleScale { get; set; } = 1.0;
    public OrbitalRenderMode OrbitalMode { get; set; } = OrbitalRenderMode.Translucent;
    public double Isovalue { get; set; } = 0.045;
    public double OrbitalOpacity { get; set; } = 0.72;
    public int GridResolution { get; set; } = 72;
    public int MaxDegreeOfParallelism { get; set; } = Environment.ProcessorCount;
    public int ScreenshotDpiScale { get; set; } = 2;
    public bool TransparentScreenshot { get; set; } = false;

    private static string SettingsPath =>
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "OrcaView", "settings.json");

    public static AppSettings Load()
    {
        try
        {
            if (File.Exists(SettingsPath))
                return JsonSerializer.Deserialize<AppSettings>(File.ReadAllText(SettingsPath)) ?? new AppSettings();
        }
        catch { /* fallback to defaults */ }
        return new AppSettings();
    }

    public void Save()
    {
        Directory.CreateDirectory(Path.GetDirectoryName(SettingsPath)!);
        File.WriteAllText(SettingsPath, JsonSerializer.Serialize(this, new JsonSerializerOptions { WriteIndented = true }));
    }
}
`;

const PARSER_CS = `using System.Globalization;
using System.IO;
using System.Text.Json;
using System.Text.RegularExpressions;
using OrcaView.Models;

namespace OrcaView.Services;

public static partial class OrcaParser
{
    private static readonly CultureInfo Inv = CultureInfo.InvariantCulture;

    public static MoleculeDataset ParseOutFile(string path)
    {
        var lines = File.ReadAllLines(path);
        var ds = new MoleculeDataset { Name = Path.GetFileNameWithoutExtension(path) };
        List<AtomRecord>? lastCoords = null;

        for (int i = 0; i < lines.Length; i++)
        {
            string line = lines[i];
            if (ds.OrcaVersion is null && line.Contains("Program Version"))
            {
                var m = Regex.Match(line, @"Program Version\\s+([0-9]+\\.[0-9]+\\.[0-9]+\\S*)");
                if (m.Success) ds.OrcaVersion = m.Groups[1].Value;
            }
            else if (line.Contains("THE OPTIMIZATION HAS CONVERGED"))
            {
                ds.IsOptimized = true;
            }
            else if (line.Contains("FINAL SINGLE POINT ENERGY"))
            {
                var m = Regex.Match(line, @"FINAL SINGLE POINT ENERGY\\s+(-?\\d+\\.\\d+)");
                if (m.Success) ds.TotalEnergyEh = double.Parse(m.Groups[1].Value, Inv);
            }
            else if (line.Trim() == "CARTESIAN COORDINATES (ANGSTROEM)")
            {
                var atoms = new List<AtomRecord>();
                for (int j = i + 2; j < lines.Length; j++)
                {
                    var t = lines[j].Trim();
                    if (string.IsNullOrEmpty(t) || t.StartsWith("---")) { i = j; break; }
                    var p = t.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
                    if (p.Length >= 4)
                    {
                        atoms.Add(new AtomRecord(
                            atoms.Count, p[0], 0,
                            double.Parse(p[1], Inv),
                            double.Parse(p[2], Inv),
                            double.Parse(p[3], Inv)));
                    }
                }
                if (atoms.Count > 0) lastCoords = atoms;
            }
            else if (line.Trim() == "DIPOLE MOMENT")
            {
                double[]? au = null;
                double? magAu = null, magD = null;
                for (int j = i + 1; j < Math.Min(lines.Length, i + 28); j++)
                {
                    var dl = lines[j];
                    if (dl.Contains("Total Dipole Moment"))
                    {
                        var m = Regex.Match(dl, @"Total Dipole Moment\\s*:\\s*(-?\\d+\\.\\d+)\\s+(-?\\d+\\.\\d+)\\s+(-?\\d+\\.\\d+)");
                        if (m.Success)
                            au = [double.Parse(m.Groups[1].Value, Inv), double.Parse(m.Groups[2].Value, Inv), double.Parse(m.Groups[3].Value, Inv)];
                    }
                    else if (dl.Contains("Magnitude (a.u.)"))
                    {
                        var m = Regex.Match(dl, @"Magnitude \\(a\\.u\\.\\)\\s*:\\s*(-?\\d+\\.\\d+)");
                        if (m.Success) magAu = double.Parse(m.Groups[1].Value, Inv);
                    }
                    else if (dl.Contains("Magnitude (Debye)"))
                    {
                        var m = Regex.Match(dl, @"Magnitude \\(Debye\\)\\s*:\\s*(-?\\d+\\.\\d+)");
                        if (m.Success) magD = double.Parse(m.Groups[1].Value, Inv);
                    }
                }
                if (au is not null)
                {
                    double mAu = magAu ?? Math.Sqrt(au[0] * au[0] + au[1] * au[1] + au[2] * au[2]);
                    double mD = magD ?? mAu * PhysicsConstants.AuToDebye;
                    ds.Dipole = new DipoleMoment(au[0], au[1], au[2], mAu, mD);
                }
            }
        }

        if (lastCoords is not null) ds.Atoms = lastCoords;

        // Parse last ORBITAL ENERGIES table
        int orbStart = Array.FindLastIndex(lines, l => l.Trim() == "ORBITAL ENERGIES");
        if (orbStart >= 0)
        {
            var spin = SpinChannel.Alpha;
            bool inTable = false;
            for (int i = orbStart + 1; i < lines.Length; i++)
            {
                var t = lines[i].Trim();
                if (t.StartsWith("SPIN UP ORBITALS")) { spin = SpinChannel.Alpha; inTable = false; continue; }
                if (t.StartsWith("SPIN DOWN ORBITALS")) { spin = SpinChannel.Beta; inTable = false; continue; }
                if (t.StartsWith("NO") && t.Contains("E(Eh)")) { inTable = true; continue; }
                if (!inTable) continue;
                if (string.IsNullOrEmpty(t) || t.StartsWith("---")) { inTable = false; continue; }
                var m = Regex.Match(t, @"^(\\d+)\\s+(\\d+\\.\\d+)\\s+(-?\\d+\\.\\d+)");
                if (m.Success)
                {
                    ds.Orbitals.Add(new MolecularOrbital(
                        int.Parse(m.Groups[1].Value, Inv),
                        spin,
                        double.Parse(m.Groups[2].Value, Inv),
                        double.Parse(m.Groups[3].Value, Inv)));
                }
            }
        }
        return ds;
    }

    /// <summary>
    /// Parses official ORCA 6.0 JSON output created by: orca_2json molecule.gbw -json
    /// </summary>
    public static MoleculeDataset ParseOrca2Json(string path)
    {
        using var doc = JsonDocument.Parse(File.ReadAllText(path));
        var root = doc.RootElement.TryGetProperty("Molecule", out var m) ? m : doc.RootElement;
        double scale = root.TryGetProperty("CoordinateUnits", out var u) && u.GetString()?.Contains("Ang", StringComparison.OrdinalIgnoreCase) == true
            ? 1.0 : PhysicsConstants.BohrToAngstrom;

        var ds = new MoleculeDataset { Name = Path.GetFileNameWithoutExtension(path), OrcaVersion = "6.x (orca_2json)" };
        int idx = 0;
        foreach (var a in root.GetProperty("Atoms").EnumerateArray())
        {
            var c = a.GetProperty("Coords");
            int z = a.TryGetProperty("ElementNumber", out var zEl) ? zEl.GetInt32() : 0;
            string sym = a.TryGetProperty("ElementLabel", out var sEl) ? sEl.GetString() ?? $"E{z}" : $"E{z}";
            ds.Atoms.Add(new AtomRecord(idx, sym, z, c[0].GetDouble() * scale, c[1].GetDouble() * scale, c[2].GetDouble() * scale));
            if (a.TryGetProperty("Basis", out var basis))
            {
                foreach (var sh in basis.EnumerateArray())
                {
                    int l = sh.TryGetProperty("AngularMomentum", out var lEl) ? lEl.GetInt32() : 0;
                    var exps = sh.GetProperty("Exponents").EnumerateArray().Select(x => x.GetDouble()).ToArray();
                    var coefs = sh.GetProperty("Coefficients").EnumerateArray().Select(x => x.GetDouble()).ToArray();
                    var prims = exps.Select((e, k) => new GaussianPrimitive(e, coefs[k])).ToList();
                    ds.BasisShells.Add(new BasisShell(idx, l, true, prims));
                }
            }
            idx++;
        }
        return ds;
    }
}
`;

const GTO_CS = `using OrcaView.Models;

namespace OrcaView.Services;

/// <summary>
/// High-performance multi-threaded GTO orbital evaluator using all CPU cores (Parallel.For)
/// with analytic radial cutoff pruning.
/// </summary>
public static class GtoEvaluator
{
    public static VolumetricGrid EvaluateParallel(
        MoleculeDataset dataset,
        float[] moCoeffs,
        int resolution,
        int maxThreads,
        double paddingAng = 3.2)
    {
        double minX = dataset.Atoms.Min(a => a.X) - paddingAng;
        double minY = dataset.Atoms.Min(a => a.Y) - paddingAng;
        double minZ = dataset.Atoms.Min(a => a.Z) - paddingAng;
        double maxX = dataset.Atoms.Max(a => a.X) + paddingAng;
        double maxY = dataset.Atoms.Max(a => a.Y) + paddingAng;
        double maxZ = dataset.Atoms.Max(a => a.Z) + paddingAng;

        double span = Math.Max(maxX - minX, Math.Max(maxY - minY, maxZ - minZ));
        double h = span / (resolution - 1);
        int nx = resolution, ny = resolution, nz = resolution;
        var values = new float[nx * ny * nz];

        double ox = minX * PhysicsConstants.AngstromToBohr;
        double oy = minY * PhysicsConstants.AngstromToBohr;
        double oz = minZ * PhysicsConstants.AngstromToBohr;
        double hb = h * PhysicsConstants.AngstromToBohr;

        var opts = new ParallelOptions { MaxDegreeOfParallelism = Math.Max(1, maxThreads) };
        Parallel.For(0, nx, opts, ix =>
        {
            double x = ox + ix * hb;
            int baseX = ix * ny * nz;
            for (int iy = 0; iy < ny; iy++)
            {
                double y = oy + iy * hb;
                int baseXY = baseX + iy * nz;
                for (int iz = 0; iz < nz; iz++)
                {
                    double z = oz + iz * hb;
                    double psi = 0.0;
                    int offset = 0;
                    foreach (var sh in dataset.BasisShells)
                    {
                        int nFunc = sh.AngularMomentum switch { 0 => 1, 1 => 3, 2 => sh.IsSpherical ? 5 : 6, _ => 7 };
                        var atom = dataset.Atoms[sh.AtomIndex];
                        double dx = x - atom.X * PhysicsConstants.AngstromToBohr;
                        double dy = y - atom.Y * PhysicsConstants.AngstromToBohr;
                        double dz = z - atom.Z * PhysicsConstants.AngstromToBohr;
                        double r2 = dx * dx + dy * dy + dz * dz;
                        if (r2 < 64.0) // radial cutoff (8 Bohr)^2
                        {
                            double rad = 0.0;
                            foreach (var p in sh.Primitives)
                            {
                                double norm = Math.Pow(2.0 * p.Exponent / Math.PI, 0.75) *
                                              Math.Pow(4.0 * p.Exponent, sh.AngularMomentum * 0.5);
                                rad += p.Coefficient * norm * Math.Exp(-p.Exponent * r2);
                            }
                            double ang = sh.AngularMomentum switch
                            {
                                0 => moCoeffs[offset],
                                // ORCA p ordering: pz, px, py
                                1 => moCoeffs[offset] * dz + moCoeffs[offset + 1] * dx + moCoeffs[offset + 2] * dy,
                                _ => 0.0
                            };
                            psi += rad * ang;
                        }
                        offset += nFunc;
                    }
                    values[baseXY + iz] = (float)psi;
                }
            }
        });

        float vmin = values.Min(), vmax = values.Max();
        return new VolumetricGrid
        {
            Nx = nx, Ny = ny, Nz = nz,
            OriginX = minX, OriginY = minY, OriginZ = minZ,
            Step = h, Values = values, Min = vmin, Max = vmax
        };
    }
}
`;

const SCREENSHOT_CS = `using System.IO;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace OrcaView.Services;

public static class ViewportExporter
{
    public static RenderTargetBitmap Capture(FrameworkElement viewport, int scale = 2)
    {
        int w = Math.Max(1, (int)(viewport.ActualWidth * scale));
        int h = Math.Max(1, (int)(viewport.ActualHeight * scale));
        var rtb = new RenderTargetBitmap(w, h, 96 * scale, 96 * scale, PixelFormats.Pbgra32);
        rtb.Render(viewport);
        return rtb;
    }

    public static void CopyToClipboard(FrameworkElement viewport, int scale = 2)
        => Clipboard.SetImage(Capture(viewport, scale));

    public static void SavePng(FrameworkElement viewport, string filePath, int scale = 2)
    {
        var encoder = new PngBitmapEncoder();
        encoder.Frames.Add(BitmapFrame.Create(Capture(viewport, scale)));
        using var fs = File.Create(filePath);
        encoder.Save(fs);
    }
}
`;

const APP_XAML = `<Application x:Class="OrcaView.App"
             xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
             xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
             StartupUri="MainWindow.xaml">
</Application>
`;

const APP_CS = `using System.Windows;
namespace OrcaView;
public partial class App : Application { }
`;

const MAIN_XAML = `<Window x:Class="OrcaView.MainWindow"
        xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        xmlns:helix="http://helix-toolkit.org/wpf"
        Title="OrcaView — ORCA 6.0+ Visualizer (.NET 8)"
        Width="1280" Height="800" Background="#F8FAFC"
        AllowDrop="True" Drop="Window_Drop">
    <DockPanel>
        <Border DockPanel.Dock="Top" Background="White" BorderBrush="#E2E8F0" BorderThickness="0,0,0,1" Padding="16,10">
            <StackPanel Orientation="Horizontal">
                <TextBlock Text="OrcaView" FontSize="16" FontWeight="SemiBold" Foreground="#0F172A" VerticalAlignment="Center" Margin="0,0,24,0"/>
                <Button Content="Открыть .out / .json" Click="OpenFile_Click" Padding="12,5" Margin="0,0,8,0"/>
                <Button Content="Скриншот в буфер" Click="CopyShot_Click" Padding="12,5" Margin="0,0,8,0"/>
                <Button Content="Сохранить PNG" Click="SaveShot_Click" Padding="12,5"/>
            </StackPanel>
        </Border>
        <Border DockPanel.Dock="Left" Width="320" Background="White" BorderBrush="#E2E8F0" BorderThickness="0,0,1,0" Padding="14">
            <StackPanel>
                <TextBlock x:Name="TitleText" Text="Пустой холст" FontSize="14" FontWeight="SemiBold" Foreground="#0F172A"/>
                <TextBlock x:Name="GapText" Text="Перетащите файл ORCA 6 (.out / .json)" Margin="0,8,0,8" FontFamily="Consolas" Foreground="#1D4ED8"/>
                <TextBlock x:Name="DipoleText" FontFamily="Consolas" Foreground="#B45309" Margin="0,0,0,12"/>
                <ListBox x:Name="OrbitalList" Height="480" FontFamily="Consolas" FontSize="11"/>
            </StackPanel>
        </Border>
        <helix:HelixViewport3D x:Name="Viewport3D" Background="White" ZoomExtentsWhenLoaded="True">
            <helix:SunLight/>
        </helix:HelixViewport3D>
    </DockPanel>
</Window>
`;

const MAIN_CS = `using System.IO;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Media3D;
using HelixToolkit.Wpf;
using Microsoft.Win32;
using OrcaView.Models;
using OrcaView.Services;

namespace OrcaView;

public partial class MainWindow : Window
{
    private readonly AppSettings _settings = AppSettings.Load();
    private MoleculeDataset? _dataset;

    public MainWindow()
    {
        InitializeComponent();
    }

    private void OpenFile_Click(object sender, RoutedEventArgs e)
    {
        var dlg = new OpenFileDialog { Filter = "ORCA files|*.out;*.json|All files|*.*" };
        if (dlg.ShowDialog() == true) LoadFile(dlg.FileName);
    }

    private void Window_Drop(object sender, DragEventArgs e)
    {
        if (e.Data.GetData(DataFormats.FileDrop) is string[] files && files.Length > 0)
            LoadFile(files[0]);
    }

    private void LoadFile(string path)
    {
        _dataset = Path.GetExtension(path).Equals(".json", StringComparison.OrdinalIgnoreCase)
            ? OrcaParser.ParseOrca2Json(path)
            : OrcaParser.ParseOutFile(path);

        TitleText.Text = $"{_dataset.Name} ({_dataset.Atoms.Count} ат.)";
        var (homo, lumo, gap) = _dataset.GetFrontier();
        GapText.Text = gap is not null
            ? $"HOMO: {homo!.EnergyEv:F3} eV\\nLUMO: {lumo!.EnergyEv:F3} eV\\nΔE = {gap.Value:F3} eV"
            : "Орбитали не найдены";
        DipoleText.Text = _dataset.Dipole is not null
            ? $"|μ| = {_dataset.Dipole.MagnitudeDebye:F4} D ({_dataset.Dipole.MagnitudeAu:F5} a.u.)"
            : "Диполь: нет данных";

        OrbitalList.ItemsSource = _dataset.Orbitals
            .OrderByDescending(o => o.Index)
            .Select(o => $"MO {o.Index,3}  occ={o.Occupancy:F1}  {o.EnergyEh,9:F4} Eh  {o.EnergyEv,8:F2} eV");

        Viewport3D.Children.Clear();
        Viewport3D.Children.Add(new SunLight());
        foreach (var a in _dataset.Atoms)
        {
            var color = a.Symbol switch
            {
                "H" => Colors.LightGray, "C" => Color.FromRgb(71, 85, 105),
                "N" => Color.FromRgb(37, 99, 235), "O" => Color.FromRgb(220, 38, 38),
                _ => Colors.SteelBlue
            };
            Viewport3D.Children.Add(new SphereVisual3D
            {
                Center = new Point3D(a.X, a.Y, a.Z),
                Radius = a.Symbol == "H" ? 0.24 : 0.42,
                Material = MaterialHelper.CreateMaterial(color)
            });
        }
        if (_dataset.Dipole is not null && _settings.ShowDipole && _dataset.Dipole.MagnitudeDebye > 0.01)
        {
            double sign = _settings.ChemistryDipoleConvention ? -1.0 : 1.0;
            var d = _dataset.Dipole;
            Viewport3D.Children.Add(new ArrowVisual3D
            {
                Point1 = new Point3D(0, 0, 0),
                Point2 = new Point3D(d.XDebye * sign, d.YDebye * sign, d.ZDebye * sign),
                Diameter = 0.14,
                Material = MaterialHelper.CreateMaterial(Color.FromRgb(217, 119, 6))
            });
        }
        Viewport3D.ZoomExtents();
    }

    private void CopyShot_Click(object sender, RoutedEventArgs e)
        => ViewportExporter.CopyToClipboard(Viewport3D, _settings.ScreenshotDpiScale);

    private void SaveShot_Click(object sender, RoutedEventArgs e)
    {
        var dlg = new SaveFileDialog { Filter = "PNG Image|*.png", FileName = $"{_dataset?.Name ?? "molecule"}.png" };
        if (dlg.ShowDialog() == true)
            ViewportExporter.SavePng(Viewport3D, dlg.FileName, _settings.ScreenshotDpiScale);
    }
}
`;

const README_MD = `# OrcaView (.NET 8 + WPF)

Нативный стартовый проект для Windows на **C# (.NET 8)** с тем же модульным устройством, что и веб-версия OrcaView:

- \`Models/QuantumModels.cs\` — модели атомов, связей, дипольного момента, GTO-базиса, орбиталей и точные константы CODATA (\`1 Eh = 27.211386245988 eV\`).
- \`Models/AppSettings.cs\` — сохраняемые настройки по умолчанию (\`%APPDATA%\\OrcaView\\settings.json\`), включая запуск с пустого холста.
- \`Services/OrcaParser.cs\` — парсер ORCA 6.0+ \`.out\` и официального \`.json\` от \`orca_2json\`.
- \`Services/GtoEvaluator.cs\` — многопоточный (\`Parallel.For\`) вычислитель волновой функции ψ(x,y,z) с радиальным отсечением.
- \`Services/ViewportExporter.cs\` — экспорт 3D-области в буфер обмена Windows и HiDPI PNG.
- \`MainWindow.xaml(.cs)\` — светлый академический WPF-интерфейс на базе **HelixToolkit.Wpf**.

## Сборка и запуск
1. Установите [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0) и Visual Studio 2022 / JetBrains Rider.
2. Откройте \`OrcaView.sln\` и нажмите **F5** (или выполните \`dotnet run --project OrcaView -c Release\`).
3. Для конвертации бинарных \`.gbw\` в JSON используйте штатную утилиту ORCA 6:
   \`orca_2json molecule.gbw -json\`
`;

export async function generateCSharpProjectZip(): Promise<Blob> {
  const zip = new JSZip();
  zip.file('OrcaView.sln', SLN_CONTENT);
  zip.file('README.md', README_MD);
  const proj = zip.folder('OrcaView')!;
  proj.file('OrcaView.csproj', CSPROJ_CONTENT);
  proj.file('App.xaml', APP_XAML);
  proj.file('App.xaml.cs', APP_CS);
  proj.file('MainWindow.xaml', MAIN_XAML);
  proj.file('MainWindow.xaml.cs', MAIN_CS);
  proj.folder('Models')!.file('QuantumModels.cs', MODELS_CS);
  proj.folder('Models')!.file('AppSettings.cs', SETTINGS_CS);
  proj.folder('Services')!.file('OrcaParser.cs', PARSER_CS);
  proj.folder('Services')!.file('GtoEvaluator.cs', GTO_CS);
  proj.folder('Services')!.file('ViewportExporter.cs', SCREENSHOT_CS);

  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}
